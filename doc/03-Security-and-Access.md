# Security & Access Control Document
## Smart Appointment Scheduling & Management System — MVP

Companion to [01-PRD.md](01-PRD.md) and [02-Technical-Architecture.md](02-Technical-Architecture.md). Every rule here is **mandatory** for implementation — tickets in [05-Feature-Tickets.md](05-Feature-Tickets.md) reference these section numbers.

---

## 1. Threat Model (MVP-scale, realistic)

| Threat | Vector | Primary mitigation |
|---|---|---|
| Account takeover | Credential stuffing, weak passwords | bcrypt, rate limiting, generic auth errors (§2, §7) |
| Privilege escalation | Customer calling admin APIs; self-registering as admin | Server-side RBAC middleware; no `role` accepted from any request body (§3) |
| IDOR (reading/cancelling others' bookings) | Guessing appointment IDs | Ownership checks on every customer resource (§3.3) |
| Payment forgery | Faking "payment succeeded" | Booking confirmed **only** via signature-verified Stripe webhook — never from a client redirect (§5) |
| Double-booking / race abuse | Concurrent booking requests | DB transaction + partial unique index (Architecture §6) |
| Injection | NoSQL operator injection, XSS | Zod validation, mongo-sanitize, React's default escaping, no `dangerouslySetInnerHTML` (§4) |
| Token theft | XSS reading storage; CSRF on cookie | Access token in memory only; refresh token httpOnly+SameSite (§2.2) |
| Secret leakage | Committed `.env`, keys in frontend | `.gitignore`d envs, secrets only server-side, Stripe **test** keys for FYP (§6) |
| Spam/abuse | Bot signups, booking floods | Rate limits per route class (§7) |

Out of scope for MVP (state in FYP report as future work): 2FA, email verification on signup, CAPTCHA, audit logging beyond structured request logs, penetration testing.

## 2. Authentication

### 2.1 Passwords
- Hash with **bcrypt, cost 12**. Never store or log plaintext.
- Minimum 8 characters (Zod-enforced). No arbitrary composition rules (NIST guidance).
- Login errors are always the generic *"Invalid email or password"* — never reveal whether the email exists.

### 2.2 Tokens — split-token pattern
| Token | Lifetime | Transport | Storage |
|---|---|---|---|
| **Access JWT** | 15 min | `Authorization: Bearer` header | **JS memory only** (React state) — never localStorage |
| **Refresh JWT** | 7 days | `httpOnly; Secure; SameSite=Strict` cookie scoped to `/api/v1/auth` | Browser cookie jar — invisible to JS |

- Access payload: `{ sub: userId, role, iat, exp }`. Nothing sensitive.
- Separate signing secrets (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`), each ≥ 32 random bytes.
- **Refresh rotation:** every `/auth/refresh` issues a new refresh token and stores its **hash** on the user (`refreshTokenHash`). A presented refresh token that doesn't match the stored hash ⇒ reject and clear the stored hash (revokes the family — handles token theft/replay).
- Logout: clear cookie + null the stored hash.
- Frontend: Axios interceptor transparently calls `/auth/refresh` on a 401 once, then retries; second failure ⇒ redirect to login. On app load, one silent refresh restores the session (this is why memory-only access tokens survive page reloads).

### 2.3 Why not localStorage
An XSS payload can read localStorage and exfiltrate a long-lived token. Memory-only access tokens cap exposure to 15 minutes; the refresh token is unreadable by JS entirely. This is the standard answer if examiners ask.

## 3. Authorization (RBAC)

### 3.1 Roles
`customer` and `admin` (PRD D-02). The admin account is created **only** by the seed script from `ADMIN_EMAIL`/`ADMIN_PASSWORD` env vars (PRD D-16). `/auth/register` hard-codes `role: 'customer'` server-side; a `role` field in the request body is stripped by Zod (`.strict()` schemas).

### 3.2 Middleware chain
```js
router.post('/admin/services', requireAuth, requireRole('admin'), validate(schema), controller)
```
- `requireAuth` — verifies access JWT, loads `req.user`, rejects inactive users.
- `requireRole('admin')` — 403 on mismatch. **Every** `/admin/*` route carries it; enforced by mounting the whole admin router behind it (impossible to forget on one route).

### 3.3 Ownership (anti-IDOR)
Every customer-facing appointment operation queries by **id AND customer**:
```js
Appointment.findOne({ _id: id, customer: req.user.id })   // not findById(id)
```
404 (not 403) on miss — don't confirm the resource exists. Applies to: view, cancel, reschedule.

### 3.4 Permission matrix
| Action | Public | Customer | Admin |
|---|---|---|---|
| Browse services/providers/availability | ✔ | ✔ | ✔ |
| Register / login | ✔ | — | — |
| Create booking, pay | | ✔ | ✔ |
| View **own** bookings | | ✔ | ✔ |
| Cancel/reschedule **own** booking (>24 h) | | ✔ | ✔ |
| View **all** bookings | | | ✔ |
| Cancel **any** booking (no 24 h limit) | | | ✔ |
| Mark completed / no-show | | | ✔ |
| CRUD services / providers / blocks | | | ✔ |
| View stats | | | ✔ |

**Business-rule enforcement is server-side.** The UI disabling a cancel button inside 24 h is UX; the API independently rejects it (`403 CANCEL_WINDOW_PASSED`). Same for slot validity, price (always `priceAtBooking` from the DB, never a client-sent amount), and status transitions (BR-7 whitelist).

## 4. Input Validation & Injection Defense

- **Zod schemas on every route** via a `validate(schema)` middleware covering `body`, `params`, `query`. Schemas are `.strict()` — unknown keys rejected. Invalid input ⇒ `400` with field-level messages.
- **NoSQL injection:** `express-mongo-sanitize` strips `$`/`.` keys from all input; additionally Zod's typed fields (e.g. `z.string().email()`) never pass objects through to queries.
- **ObjectId params** validated with a Zod refinement before hitting Mongoose (prevents cast-error 500s and probing).
- **XSS:** React escapes by default; `dangerouslySetInnerHTML` is banned. API responses are JSON only (`Content-Type: application/json`), never reflected HTML. Email templates interpolate only DB-validated fields.
- **Dates:** all date inputs parsed as ISO 8601 and range-checked (BR-5) — no `new Date(userString)` without validation.

## 5. Payment Security

- **Stripe Checkout hosted page** (PRD D-13): card data never touches our servers or origin ⇒ minimal PCI scope (SAQ A).
- **Only the webhook confirms bookings.** The success-redirect URL shows a "confirming your booking…" page that polls the appointment status; it is *presentational*. A user visiting the success URL without paying changes nothing.
- **Webhook verification:** `stripe.webhooks.constructEvent(rawBody, sig, STRIPE_WEBHOOK_SECRET)`. The webhook route is mounted with `express.raw()` **before** the global `express.json()` body parser (classic integration bug — a ticket calls this out).
- **Idempotency:** duplicate `checkout.session.completed` events are no-ops (status already `confirmed`).
- **Amount integrity:** the Checkout Session is created server-side from `priceAtBooking`; the client never sends an amount.
- Secret key and webhook secret live only in server env. The publishable key is not needed at all (hosted Checkout redirect).
- FYP demo runs entirely in **Stripe test mode** with test cards (`4242 4242 4242 4242`).

## 6. Secrets & Configuration Hygiene

- `.env` files git-ignored from the first commit; `.env.example` (placeholder values) committed instead.
- Boot-time Zod validation of env (Architecture §8) — misconfiguration fails fast and loudly.
- No secrets in the React bundle: anything prefixed `VITE_` is public by definition; only `VITE_API_URL` is allowed.
- Production secrets entered directly in Render/Vercel dashboards, never committed.
- MongoDB Atlas: SRV connection string with a dedicated DB user (not the Atlas account), IP access list set to Render's needs, TLS on by default.

## 7. Transport & HTTP Hardening

| Control | Implementation |
|---|---|
| HTTPS | Terminated by Vercel/Render automatically; `Secure` cookies require it in prod |
| Security headers | `helmet()` defaults (no CSP customization needed for a JSON API) |
| CORS | `cors({ origin: CLIENT_URL, credentials: true })` — exact origin, not `*` (credentials mode requires it anyway) |
| Rate limiting (`express-rate-limit`) | `/auth/login` + `/auth/register`: **10 / 15 min / IP**; booking + cancel + reschedule: **30 / 15 min / IP**; global API: **300 / 15 min / IP** |
| Payload size | `express.json({ limit: '50kb' })` |
| Error handling | Central error middleware: log full error server-side (with request id), return only `{ error: { code, message } }` — **no stack traces or Mongoose internals to clients**; 500s get a generic message |
| Logging | `morgan` (or pino) request logs; auth failures and webhook events logged; **never** log passwords, tokens, or full card metadata |

## 8. Data Protection & Privacy

- PII held: name, email, phone, appointment history. No card data (Stripe holds it), no health details (service names only).
- Soft deletes (PRD D-12) keep records; deactivated users can't log in (`isActive` checked in `requireAuth`).
- Mongoose queries exclude `passwordHash`/`refreshTokenHash` by default (`select: false` on the schema fields).
- Emails contain booking details only; the cancellation link in emails goes to the login-protected app (no signed magic links in MVP — one less token system).

## 9. Security Checklist (Definition of Done — verify before the defense)

- [ ] Register with `"role": "admin"` in the body → account is still `customer`
- [ ] Customer JWT calling `GET /admin/appointments` → 403
- [ ] Cancelling another user's appointment id → 404
- [ ] Booking with tampered price in request → price ignored (server snapshot used)
- [ ] Fake webhook (bad signature) → 400, booking stays `pending_payment`
- [ ] Replayed real webhook → still exactly one confirmation email, status unchanged
- [ ] 11th login attempt in 15 min → 429
- [ ] `{"email": {"$gt": ""}}` in login body → 400, not a query
- [ ] Access token absent from localStorage/sessionStorage (DevTools check)
- [ ] `git log --all -- '*.env'` shows nothing; repo grep for `sk_test`/`whsec_` clean
- [ ] API error response for a thrown exception contains no stack trace
- [ ] Two browsers booking the same slot → one 409 with a friendly message
