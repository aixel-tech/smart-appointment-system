# Feature Ticket List
## Smart Appointment Scheduling & Management System — MVP

Build backlog derived from [01-PRD.md](01-PRD.md) (requirements & business rules BR-x), [02-Technical-Architecture.md](02-Technical-Architecture.md) (design), [03-Security-and-Access.md](03-Security-and-Access.md) (SEC §x), [04-Frontend-Spec.md](04-Frontend-Spec.md) (FE §x).

**How to use:** work phases in order; inside a phase, respect the *Depends on* column. Each ticket is one logical unit ≈ one or a few small commits (per repo commit-hygiene rules). Sizes: S ≈ ≤half day, M ≈ 1 day, L ≈ 2 days.

Status legend: every ticket starts `[ ]`; mark `[x]` when its acceptance criteria pass.

---

## Phase 0 — Foundation

### [x] T-001 · Scaffold monorepo (S)
Create `client/` (Vite + React + Tailwind configured) and `server/` (Express skeleton with `/api/v1/health`), root README with run instructions, `.gitignore` (node_modules, `.env*`), `.env.example` for both sides.
**AC:** `npm run dev` in both dirs works; `GET /api/v1/health` → `{status:'ok'}`; Tailwind class renders.

### [x] T-002 · Env validation + Mongo connection (S) — depends: T-001
Zod-validated config module (Arch §8); Mongoose connect with fail-fast on bad URI; server refuses to boot with missing env, listing the missing keys.
**AC:** deleting a required var aborts boot with a clear message.

### [x] T-003 · API conventions: error envelope, middleware baseline (S) — depends: T-002
Central error handler (`{error:{code,message}}`, no stack traces — SEC §7), 404 handler, `helmet`, `cors` (exact `CLIENT_URL`, credentials), `express-mongo-sanitize`, `express.json({limit:'50kb'})`, morgan logging, global rate limiter (300/15 min), `validate(zodSchema)` middleware.
**AC:** thrown test error returns clean envelope + logs server-side; unknown route → 404 envelope; `$gt` keys stripped from bodies.

## Phase 1 — Auth & Accounts

### [x] T-010 · User model + register/login (M) — depends: T-003
User schema (Arch §4.1, `select:false` on hashes), `POST /auth/register` (bcrypt 12, role hard-coded `customer` — SEC §3.1), `POST /auth/login` (generic error — SEC §2.1). Both return access JWT + set refresh cookie.
**AC:** duplicate email → 409; weak password → 400; `role:"admin"` in body ignored; login wrong password → generic 401.

### [x] T-011 · Refresh rotation + logout + requireAuth/requireRole (M) — depends: T-010
`POST /auth/refresh` with rotation + hash-mismatch revocation (SEC §2.2), `POST /auth/logout`, `requireAuth` (rejects inactive users) and `requireRole` middleware.
**AC:** refresh returns new pair and old refresh token becomes invalid; customer token on an admin-guarded test route → 403.

### [x] T-012 · Auth rate limits (S) — depends: T-010
10/15 min/IP on login + register (SEC §7).
**AC:** 11th attempt → 429 envelope.

### [~] T-013 · Seed script (S) — depends: T-010
`npm run seed`: admin from `ADMIN_EMAIL/ADMIN_PASSWORD` (upsert), plus demo data — 4 services, 3 providers with weekly hours, 1 demo customer, a handful of past/future appointments for the dashboard. Idempotent (safe to re-run).
**AC:** fresh DB + seed → admin can log in; demo data visible later in admin UI.
> **Partial:** admin + demo customer + idempotent framework done and tested.
> Catalog/appointment demo data deferred to T-020/T-032 (their models don't
> exist yet) — the seed has a marked slot for it.

### [x] T-014 · Profile endpoints (S) — depends: T-011
`GET/PATCH /me` (name, phone only — email/role immutable).
**AC:** patching `role` or `email` is rejected by the `.strict()` schema.

### [x] T-015 · FE: auth plumbing + pages (M) — depends: T-011, T-001
AuthContext (memory access token), axios instance + 401→refresh→retry interceptor, silent refresh on app load (FE §1, SEC §2.2), `/login` + `/register` pages with react-hook-form+Zod, `RequireAuth` guard with `?next=`, MainLayout navbar (login/logout state).
**AC:** login survives refresh; session-expired path redirects gracefully; token absent from localStorage (SEC checklist).

## Phase 2 — Catalog (models + admin CRUD)

### [x] T-020 · Service + Provider + Block models (S) — depends: T-002
Schemas per Arch §4.2–4.4 incl. weeklyHours validation (HH:MM, start<end, weekday 0–6) and duration enum {30,60,90,120} (BR-1).
**AC:** invalid weeklyHours or duration rejected at model level.

### [x] T-021 · Admin services CRUD API (S) — depends: T-020, T-011
`GET/POST /admin/services`, `PATCH /admin/services/:id` (edit + `isActive` toggle; soft delete only — D-12). Public `GET /services` (active only).
**AC:** deactivated service absent from public list, present in admin list.

### [x] T-022 · Admin providers CRUD API (M) — depends: T-020, T-011
`GET/POST/PATCH /admin/providers` incl. services assignment + weeklyHours. Public `GET /providers?serviceId=` (active, offering that service).
**AC:** provider without the service excluded from public query.

### [x] T-023 · Blocks API (S) — depends: T-020, T-011
`GET/POST/DELETE /admin/blocks` (+ provider + date-range filter). Validate end > start.
**AC:** CRUD works; overlap with existing appointments allowed (blocks only affect *future availability*, documented behavior).

### [x] T-024 · FE: AdminLayout + services page (M) — depends: T-015, T-021
Sidebar layout, `/admin/services` table + create/edit modal + active toggle w/ ConfirmDialog (FE §6.3), shared components (Button, Modal, FormField, StatusBadge, Toast, EmptyState) built here.
**AC:** FE §9 item 6 (service half); three-state rendering (loading/error/empty) verified.

### [x] T-025 · FE: providers + blocks pages (M) — depends: T-024, T-022, T-023
`/admin/providers` with WeeklyHoursEditor (30-min step selects, FE §6.4); `/admin/blocks` list + create form (FE §6.5).
**AC:** FE §9 item 6 (provider half); hours validation inline.

## Phase 3 — Availability & Booking Engine (the core)

### [x] T-030 · Time utilities (S) — depends: T-002
`server/src/utils/time.js`: business-TZ↔UTC conversion (date-fns-tz + `BUSINESS_TIMEZONE`), 30-min alignment check, overlap predicate `(aStart < bEnd && bStart < aEnd)`. Pure functions.
**AC:** unit tests incl. a DST-shift date (documented as N/A for Asia/Karachi but the helper is generic).

### [x] T-031 · Availability service + endpoint (L) — depends: T-030, T-020
`GET /availability?providerId=&serviceId=&date=` per Arch §6.1: weeklyHours → candidates → subtract blocks + live appointments → filter past + 60-day horizon (BR-5).
**AC:** unit tests: slot at working-hours edge fits exactly; 90-min service near closing excluded; block mid-day removes overlapping candidates; `pending_payment` bookings occupy slots; past-day → empty.

### [x] T-032 · Appointment model + booking transaction (L) — depends: T-031
Appointment schema + **partial unique index** (Arch §4.5); `POST /appointments` inside a Mongoose transaction per Arch §6.2 (re-validate → conflict check → insert `pending_payment` with `expiresAt`+`priceAtBooking`); map E11000 → 409 `SLOT_TAKEN`.
**AC:** integration test fires two concurrent identical bookings (mongodb-memory-server replica set) → exactly one succeeds, other gets 409. **This test is the proof for PRD success criterion 3 — do not skip.**

### [x] T-033 · My appointments + cancel + reschedule API (M) — depends: T-032
`GET /appointments/mine?scope=`, `POST /appointments/:id/cancel` (BR-4 24 h guard, `cancelledBy`), `POST /appointments/:id/reschedule` (24 h guard + transactional conflict check on new slot). All ownership-scoped queries (SEC §3.3 — `{_id, customer}`).
**AC:** cancel at 23 h → 403 `CANCEL_WINDOW_PASSED`; other user's id → 404; reschedule to taken slot → 409; cancelled slot immediately reappears in availability.

### [x] T-034 · expirePending job (S) — depends: T-032
node-cron every minute: `pending_payment` past `expiresAt` → `expired` (BR-3).
**AC:** expired booking's slot returns to availability; job is idempotent.

## Phase 4 — Payments

### [x] T-040 · Stripe Checkout session creation (M) — depends: T-032
Extend `POST /appointments`: after commit, create Checkout Session (server-side amount from `priceAtBooking` — SEC §5; metadata `appointmentId`; success/cancel URLs from `CLIENT_URL`), save `stripeSessionId`, return `{checkoutUrl}`. On Stripe failure → mark appointment `expired`, return 502.
**AC:** manual test with Stripe test key redirects to a correct-amount Checkout page.

### [x] T-041 · Stripe webhook (M) — depends: T-040
`POST /webhooks/stripe` with `express.raw()` mounted **before** the json parser (SEC §5 — known footgun), signature verification, `checkout.session.completed` → confirm per Arch §6.3 (idempotent; expired-then-paid edge logged for admin).
**AC:** bad signature → 400 & status unchanged; valid event → `confirmed`+`paidAt`; replay → no-op; SEC checklist webhook items pass. Document `stripe listen` usage in README.

### [x] T-042 · FE: booking wizard (L) — depends: T-015, T-031, T-040
`/book` four-step wizard per FE §5.2 incl. "Any provider" merge (FE-03), login redirect preserving selections, 409 graceful recovery, redirect to `checkoutUrl`.
**AC:** FE §9 items 2 (through Stripe redirect) & 3.

### [x] T-043 · FE: landing + payment result pages (M) — depends: T-042, T-041
Landing with ServiceCards (FE §5.1); `/booking/success` polling → confirmed state (never claims success early — SEC §5); `/booking/cancelled` with retry.
**AC:** paying with `4242…` test card lands on success page showing confirmed booking.

## Phase 5 — Notifications

### [x] T-050 · Mailer + transactional emails (M) — depends: T-041, T-033
Nodemailer SMTP wrapper (Arch §7); templates: confirmation (on webhook), cancellation (customer- and admin-initiated), reschedule. Fire-and-forget with error logging — email failure never fails the request.
**AC:** each event delivers a well-formed email (manual check); SMTP outage doesn't 500 the API.

### [x] T-051 · Reminder job (M) — depends: T-050
node-cron q15 min per Arch §6.4/BR-6: confirmed, start within [now+23 h, now+25 h], `reminderSentAt:null` → send + stamp. `REMINDER_OFFSET_MINUTES` demo override.
**AC:** unit test on window+idempotency (run twice → one send); cancelled bookings never reminded; demo mode fires within minutes — **this is the PRD success criterion 4 demo**.

## Phase 6 — Customer & Admin UI completion

### [x] T-060 · FE: my appointments page (M) — depends: T-033, T-043
FE §5.4: tabs, AppointmentCards, 24 h-aware cancel with ConfirmDialog, reschedule modal reusing the slot picker.
**AC:** FE §9 item 4.

### [x] T-061 · Admin appointments API + stats endpoint (M) — depends: T-033
`GET /admin/appointments` (filters + pagination), `POST /admin/appointments/:id/cancel` (no 24 h limit, emails customer), `POST /admin/appointments/:id/status` (completed/no_show, past confirmed only — BR-7 whitelist), `GET /admin/stats` via aggregation (today count, week count, month revenue = sum `priceAtBooking` of paid non-cancelled, last-30-days series).
**AC:** invalid transition (e.g. completed→cancelled) → 400; stats match seeded data by hand-check.

### [x] T-062 · FE: admin dashboard (M) — depends: T-061, T-024
FE §6.1: three StatCards, Recharts 30-day chart, today's schedule with `refetchInterval: 5000`.
**AC:** new booking appears ≤5 s without manual refresh — **PRD success criterion 2 demo**; FE §9 item 5.

### [x] T-063 · FE: admin appointments page (M) — depends: T-061, T-024
FE §6.2: filter bar, paginated table (stacked cards on mobile), cancel + mark completed/no-show actions.
**AC:** filters combine correctly; actions update via refetch with toasts.

### [x] T-064 · FE: profile page + polish pass (S) — depends: T-014, T-060
`/profile` form; 404 page; ErrorBoundary; favicon/title; empty/loading states audit across all pages.
**AC:** FE §9 item 1 (mobile 360 px, no horizontal scroll anywhere).

## Phase 7 — Hardening, Deploy, Demo

### [ ] T-070 · Booking-flow rate limits + security checklist run (S) — depends: T-041, T-033
30/15 min limiter on booking/cancel/reschedule; then execute the **full SEC §9 checklist**, fixing anything that fails.
**AC:** every SEC §9 box checked, evidenced in a `doc/security-checklist-results.md`.

### [ ] T-071 · API spine test (M) — depends: T-041, T-033
Supertest end-to-end: register → login → book → mock-signed webhook → appears in /mine → cancel → freed slot. Plus the T-032 race test kept green in CI-able `npm test`.
**AC:** `npm test` passes from a clean checkout.

### [ ] T-072 · Deployment (M) — depends: T-070
Atlas M0 + Render (server, env vars, health check) + Vercel (client) + Stripe webhook endpoint (live URL, new `whsec`) + Brevo SMTP. Document all steps in README. Note Render cold-start caveat for the defense (Arch §11).
**AC:** full booking flow (with real emails) works on the public URLs.

### [ ] T-073 · Demo prep (S) — depends: T-072, T-062
Re-run seed against production DB with presentable data; write `doc/demo-script.md` following FE §9 order incl. two-browser race and fast-reminder demo (`REMINDER_OFFSET_MINUTES`); screenshots for the FYP report.
**AC:** a teammate can run the whole demo from the script alone in <10 min.

---

## Dependency graph (phase level)

```
P0 Foundation ─▶ P1 Auth ─▶ P2 Catalog ─▶ P3 Booking engine ─▶ P4 Payments ─▶ P5 Notifications
                                                    │                    │
                                                    └──────────▶ P6 UI completion ─▶ P7 Deploy & demo
```

## Sizing summary

| Phase | Tickets | Rough effort |
|---|---|---|
| P0 Foundation | 3 | 1–2 days |
| P1 Auth | 6 | 3–4 days |
| P2 Catalog | 6 | 3–4 days |
| P3 Booking engine | 5 | 4–5 days |
| P4 Payments | 4 | 3–4 days |
| P5 Notifications | 2 | 1–2 days |
| P6 UI completion | 5 | 4–5 days |
| P7 Deploy & demo | 4 | 2–3 days |
| **Total** | **35** | **~4–5 weeks of focused work** |

## Post-MVP backlog (future work section of the FYP report)

Provider self-service login · SMS reminders (Twilio) · Google Calendar sync · automated Stripe refunds on cancellation · email verification + password reset · multi-tenant SaaS mode · waitlists & recurring appointments · reviews/ratings · CAPTCHA on signup.
