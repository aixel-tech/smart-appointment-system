# Technical Architecture Document
## Smart Appointment Scheduling & Management System — MVP

Companion to [01-PRD.md](01-PRD.md). Business rules BR-1…BR-8 in the PRD are canonical; this document specifies *how* they are implemented.

---

## 1. Stack

| Layer | Choice | Notes |
|---|---|---|
| Frontend | **React 18 + Vite + Tailwind CSS** | SPA; Vite over CRA (CRA is deprecated) |
| Data fetching | **TanStack React Query + Axios** | Caching, refetch-on-focus (satisfies the 5-second dashboard criterion) |
| Routing | **React Router v6** | |
| Backend | **Node.js 20 LTS + Express 4** | Single API service |
| Database | **MongoDB 7 (Atlas free tier)** + **Mongoose** | Transactions require a replica set — Atlas provides this by default |
| Auth | **JWT** (access token) + refresh token in httpOnly cookie | Details in [03-Security-and-Access.md](03-Security-and-Access.md) |
| Payments | **Stripe Checkout** (hosted) + webhook | Test mode for the FYP demo |
| Email | **Nodemailer** over SMTP (Brevo free tier or Gmail app password) | Swappable transport |
| Jobs | **node-cron** inside the API process | Reminder + expiry jobs; no separate worker (MVP scale) |
| Validation | **Zod** (shared request schemas) | |
| Deployment | Vercel (frontend), Render (API), MongoDB Atlas | All free tiers |

## 2. High-Level Architecture

```
 ┌─────────────────┐        HTTPS/JSON         ┌──────────────────────────┐
 │  React SPA      │ ────────────────────────▶ │  Express API (Render)    │
 │  (Vercel)       │ ◀──────────────────────── │  ├─ REST routes          │
 └─────────────────┘                           │  ├─ Auth middleware      │
        │                                      │  ├─ Booking service      │
        │ redirect to                          │  ├─ Availability service │
        ▼                                      │  ├─ node-cron jobs       │
 ┌─────────────────┐   checkout.session.*      │  └─ Mailer (Nodemailer)  │
 │ Stripe Checkout │ ────── webhook ─────────▶ │                          │
 └─────────────────┘                           └───────────┬──────────────┘
                                                           │ Mongoose
                                                    ┌──────▼───────┐
                                                    │ MongoDB Atlas │
                                                    └──────────────┘
```

Single API process hosts routes, business logic, and the two cron jobs. No microservices, no queue, no websockets (PRD decisions D-06, D-08).

## 3. Repository Layout (monorepo)

```
smart-appointment-system/
├─ doc/                      # these documents
├─ client/                   # React app (Vite)
│  ├─ src/
│  │  ├─ api/                # axios instance + typed API functions
│  │  ├─ components/         # shared UI (see 04-Frontend-Spec.md)
│  │  ├─ features/           # auth/, booking/, appointments/, admin/
│  │  ├─ hooks/
│  │  ├─ pages/
│  │  └─ lib/                # date helpers, constants
│  └─ ...
├─ server/
│  ├─ src/
│  │  ├─ config/             # env loading + validation
│  │  ├─ models/             # Mongoose models
│  │  ├─ routes/             # route definitions only
│  │  ├─ controllers/        # request/response handling
│  │  ├─ services/           # business logic (booking, availability, stats)
│  │  ├─ jobs/               # reminders.js, expirePending.js
│  │  ├─ middleware/          # auth, rbac, validate(zod), errorHandler
│  │  ├─ utils/              # mailer, stripe client, time helpers
│  │  ├─ seeds/              # seed script (admin + demo data)
│  │  └─ app.js / server.js
│  └─ ...
└─ README.md
```

Rule: **controllers stay thin; all business logic lives in `services/`** so it is unit-testable without HTTP.

## 4. Data Model

All models get `timestamps: true`. Soft delete = `isActive: false` (PRD D-12). All dates stored as UTC `Date`.

### 4.1 User
```js
{
  name: String,            // required
  email: String,           // required, unique, lowercase
  passwordHash: String,    // bcrypt
  phone: String,           // optional
  role: 'customer' | 'admin',   // default 'customer'; admin only via seed (D-16)
  refreshTokenHash: String,     // current refresh token (hashed), nullable
  isActive: Boolean
}
```

### 4.2 Service
```js
{
  name: String,
  description: String,
  durationMinutes: Number,   // 30 | 60 | 90 | 120 (BR-1)
  price: Number,             // integer, smallest unit (paisa/cents)
  isActive: Boolean
}
```

### 4.3 Provider
```js
{
  name: String,
  title: String,             // "Dentist", "Stylist"
  photoUrl: String,          // plain URL; no file uploads in MVP
  services: [ObjectId → Service],
  weeklyHours: [{            // one entry per weekday with hours
    weekday: Number,         // 0=Sun … 6=Sat
    start: String,           // "09:00" business-local time
    end: String              // "17:00"
  }],
  isActive: Boolean
}
```

### 4.4 Block (provider unavailability)
```js
{
  provider: ObjectId → Provider,
  start: Date,               // UTC
  end: Date,
  reason: String
}
```

### 4.5 Appointment
```js
{
  customer: ObjectId → User,
  provider: ObjectId → Provider,
  service:  ObjectId → Service,
  start: Date,               // UTC
  end: Date,                 // start + service duration
  priceAtBooking: Number,    // snapshot — service price may change later
  status: 'pending_payment' | 'confirmed' | 'cancelled' | 'completed' | 'no_show' | 'expired',
  stripeSessionId: String,
  paidAt: Date,
  reminderSentAt: Date,      // idempotency for reminders (BR-6)
  expiresAt: Date,           // start of payment hold + 15 min (BR-3), null once confirmed
  cancelledBy: 'customer' | 'admin' | null
}
```

**Indexes:**
```js
// THE double-booking guard (BR-4 / success criterion 3):
appointmentSchema.index(
  { provider: 1, start: 1 },
  { unique: true,
    partialFilterExpression: { status: { $in: ['pending_payment', 'confirmed'] } } }
)
appointmentSchema.index({ customer: 1, start: -1 })
appointmentSchema.index({ status: 1, start: 1 })       // reminder & expiry jobs
```

The partial unique index means only *live* bookings occupy a slot; cancelled/expired rows don't block rebooking. Note the index guards identical `start` values — full overlap protection for mixed durations is handled by the transaction-time conflict check in §6 (the index is the race-condition backstop, the query is the correctness check).

## 5. API Design

REST, JSON, base path `/api/v1`. Auth via `Authorization: Bearer <access token>`. Errors follow one envelope:
```json
{ "error": { "code": "SLOT_TAKEN", "message": "This slot was just booked. Please pick another." } }
```

### Public
| Method | Path | Purpose |
|---|---|---|
| GET | `/services` | Active services |
| GET | `/providers?serviceId=` | Active providers offering a service |
| GET | `/availability?providerId=&serviceId=&date=YYYY-MM-DD` | Free start times for that day |

### Auth
| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register` | Customer signup → tokens |
| POST | `/auth/login` | Login → tokens |
| POST | `/auth/refresh` | New access token from refresh cookie |
| POST | `/auth/logout` | Invalidate refresh token |
| GET/PATCH | `/me` | Profile read/update |

### Customer (role: customer)
| Method | Path | Purpose |
|---|---|---|
| POST | `/appointments` | Create `pending_payment` booking → returns Stripe Checkout URL |
| GET | `/appointments/mine?scope=upcoming|past` | My bookings |
| POST | `/appointments/:id/cancel` | Cancel (BR-4 enforced server-side) |
| POST | `/appointments/:id/reschedule` | Body: new `start` (BR-4; same service/provider) |

### Payments
| Method | Path | Purpose |
|---|---|---|
| POST | `/webhooks/stripe` | `checkout.session.completed` → confirm booking. Raw body, signature-verified, **no auth middleware** |

### Admin (role: admin)
| Method | Path | Purpose |
|---|---|---|
| GET/POST | `/admin/services`, PATCH `/admin/services/:id` | Service CRUD (deactivate = PATCH `isActive`) |
| GET/POST | `/admin/providers`, PATCH `/admin/providers/:id` | Provider CRUD incl. `weeklyHours` |
| GET/POST/DELETE | `/admin/blocks` | Blocked time |
| GET | `/admin/appointments?from=&to=&providerId=&status=&page=` | Filterable bookings list |
| POST | `/admin/appointments/:id/cancel` | Admin cancel (no 24 h rule) |
| POST | `/admin/appointments/:id/status` | Mark `completed` / `no_show` (past, confirmed only) |
| GET | `/admin/stats` | `{ todayCount, weekCount, monthRevenue, last30Days: [{date, bookings, revenue}] }` |

## 6. Booking & Concurrency (the critical path)

### 6.1 Availability computation (`GET /availability`)
1. Convert requested business-local date to a UTC day window.
2. Load the provider's `weeklyHours` for that weekday → candidate start times every **30 min** (BR-1) where `start + duration ≤ working end`.
3. Load that day's `Block`s and live appointments (`pending_payment`, `confirmed`) for the provider.
4. Remove any candidate whose `[start, start+duration)` overlaps a block or a live appointment (`aStart < bEnd && bStart < aEnd`).
5. Remove past times and enforce the 60-day horizon (BR-5).
6. Return start times as ISO strings.

### 6.2 Booking creation (`POST /appointments`) — atomic
```
withTransaction(session):
  1. re-validate: service active, provider active & offers service,
     start is 30-min aligned, inside working hours, > now, < 60 days out
  2. conflict check: any live appointment or block overlapping
     [start, end) for this provider → abort 409 SLOT_TAKEN
  3. insert Appointment { status: 'pending_payment',
                          expiresAt: now + 15 min,
                          priceAtBooking: service.price }
     → the partial unique index makes a same-start race throw
       E11000, which we also map to 409 SLOT_TAKEN
commit
then (outside the transaction):
  4. create Stripe Checkout Session
       metadata: { appointmentId }, expires_at: 15 min (min ~30 min in
       Stripe — set Stripe's minimum; OUR 15-min expiry job is authoritative)
  5. save stripeSessionId on the appointment; return { checkoutUrl }
```
If step 4/5 fails, mark the appointment `expired` immediately so the slot frees.

### 6.3 Webhook confirmation
```
POST /webhooks/stripe (raw body):
  verify signature → event
  if checkout.session.completed:
    appt = findById(session.metadata.appointmentId)
    if appt.status == 'pending_payment':
        status = 'confirmed'; paidAt = now; expiresAt = null
        send confirmation email (fire-and-forget with logging)
    else: log & ignore   // idempotent — duplicate webhooks are normal
    EDGE: if appt.status == 'expired' (paid after our hold lapsed):
        mark 'confirmed' anyway if the slot is still free, else flag
        for admin attention + manual refund (log loudly). Rare; acceptable MVP handling.
  return 200 always (else Stripe retries forever)
```

### 6.4 Background jobs (node-cron, in-process)
| Job | Schedule | Logic |
|---|---|---|
| **expirePending** | every minute | `updateMany({status:'pending_payment', expiresAt:{$lt:now}}, {status:'expired'})` |
| **sendReminders** | every 15 min | find `confirmed` appointments with `start` in `[now+23h, now+25h]` and `reminderSentAt: null`; send email, set `reminderSentAt`. Window + flag = idempotent (BR-6). Demo mode: `REMINDER_OFFSET_MINUTES` env var shrinks 24 h to e.g. 2 min for the defense. |

### 6.5 Cancel / reschedule
- **Cancel:** server checks `status == 'confirmed'` and (for customers) `start - now > 24h`. Sets `cancelled`, `cancelledBy`, emails customer. Slot frees automatically (partial index).
- **Reschedule:** same guard; runs the §6.2 conflict check for the new start **in a transaction**, updates `start/end` in place (payment carries over — same service ⇒ same price snapshot).

## 7. Email

`utils/mailer.js` exposes `sendMail({to, subject, html})` over Nodemailer SMTP. Four templates (simple inline-styled HTML functions, no template engine): **confirmation**, **reminder**, **cancellation**, **reschedule**. All sends are try/caught and logged — an email failure must never fail a booking.

## 8. Configuration (env vars)

Validated at boot with Zod (`config/env.js`) — the server refuses to start with missing vars.

```
# server/.env
PORT=4000
MONGODB_URI=
JWT_ACCESS_SECRET=            # 32+ random bytes
JWT_REFRESH_SECRET=
CLIENT_URL=http://localhost:5173      # CORS + Stripe redirect URLs
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
SMTP_HOST= / SMTP_PORT= / SMTP_USER= / SMTP_PASS= / MAIL_FROM=
BUSINESS_TIMEZONE=Asia/Karachi
REMINDER_OFFSET_MINUTES=1440          # shrink for demo
ADMIN_EMAIL= / ADMIN_PASSWORD=        # consumed by seed script only

# client/.env
VITE_API_URL=http://localhost:4000/api/v1
```

## 9. Time Handling (D-09)

- **Store UTC everywhere.** Convert at the edges.
- `weeklyHours` are business-local strings ("09:00"); the availability service converts local→UTC per date using `date-fns-tz` with `BUSINESS_TIMEZONE`.
- The client formats all displayed times in the business time zone too — customer and clinic always see the same wall-clock time. One `formatInBusinessTz()` helper in `client/src/lib`; never `new Date().toLocaleString()` ad hoc.

## 10. Testing Strategy (MVP-appropriate)

| Layer | Tool | Coverage target |
|---|---|---|
| Availability + booking services | **Vitest/Jest** unit tests with `mongodb-memory-server` (replica-set mode for transactions) | The §6 logic: overlap math, 24 h guard, expiry, reminder window — this is where the marks are |
| API happy paths | Supertest: register → login → book → webhook (mocked signature) → cancel | One end-to-end spine test |
| Frontend | Manual test script in README (demo checklist) | No UI unit tests required for MVP |

## 11. Local Development & Deployment

**Local:** `docker run mongo` (or Atlas), `npm run dev` in `server/` and `client/`; `stripe listen --forward-to localhost:4000/api/v1/webhooks/stripe` for webhooks; `npm run seed` creates the admin + demo services/providers.

**Deploy:** MongoDB Atlas M0 → Render web service (server, health check `/api/v1/health`) → Vercel (client, `VITE_API_URL` pointed at Render) → Stripe dashboard webhook endpoint → Brevo SMTP creds. Render free tier sleeps after idleness — for the live defense, open the app 5 minutes early or use a keep-alive pinger.

## 12. Build-Order Summary (mirrors 05-Feature-Tickets.md)

1. Scaffold monorepo, env validation, Mongo connection, error envelope
2. Auth (register/login/refresh/RBAC) + seed script
3. Models + admin CRUD (services, providers, blocks)
4. Availability service (+ unit tests) — pure logic first
5. Booking transaction + unique index (+ race test)
6. Stripe Checkout + webhook + expiry job
7. Emails + reminder job
8. Customer frontend flow, then admin dashboard
9. Stats endpoint + chart; deploy; demo seed data
