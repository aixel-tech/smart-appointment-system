# Security Checklist Results (SEC §9)

Definition-of-done verification for the security checklist in
[03-Security-and-Access.md](03-Security-and-Access.md) §9. Each item lists how it
is enforced and the evidence (automated test or command). Run the suite with
`cd server && npm test`.

| # | Check | Status | Evidence |
|---|---|---|---|
| 1 | Register with `"role":"admin"` → account still `customer` | ✅ | `server/test/auth.test.js` — "ignores a role:admin in the body" (asserts response **and** DB). Role hard-coded server-side in `auth.service.registerUser`. |
| 2 | Customer JWT calling `GET /admin/appointments` → 403 | ✅ | `server/test/adminAppointments.test.js` + `services.test.js` — non-admin → 403; whole `/admin` subtree mounted behind `requireAuth`+`requireRole('admin')`. |
| 3 | Cancelling another user's appointment id → 404 | ✅ | `server/test/appointment.test.js` — "returns 404 for another user's appointment id" (ownership query `{_id, customer}`). |
| 4 | Booking with tampered price → price ignored | ✅ | `server/test/security.test.js` — client `price` rejected by the strict schema; `booking.service` always uses `service.price` snapshot (`priceAtBooking`). |
| 5 | Fake webhook (bad signature) → 400, booking stays `pending_payment` | ✅ | `server/test/webhookSig.test.js` — forged signature → 400 `INVALID_SIGNATURE`, status unchanged (real `stripe.webhooks.constructEvent`). |
| 6 | Replayed real webhook → exactly one confirmation, status unchanged | ✅ | `server/test/webhook.test.js` — "idempotent … replayed event" (paidAt unchanged, still `confirmed`). |
| 7 | 11th login attempt in 15 min → 429 | ✅ | `server/test/authLimiter.test.js` — 10 pass, 11th → 429 `RATE_LIMITED` (`authLimiter`, 10/15min). |
| 8 | `{"email":{"$gt":""}}` in login → 400, not a query | ✅ | `server/test/security.test.js` — `express-mongo-sanitize` strips `$`, Zod rejects non-string email → 400. |
| 9 | Access token absent from localStorage/sessionStorage | ✅ | `grep -rn "localStorage\|sessionStorage" client/src` → only the explanatory comment in `api/client.js`; token lives in module memory. |
| 10 | `git log --all -- '*.env'` clean; repo grep for `sk_test`/`whsec` clean | ✅ | `git log --all -- '*.env'` → empty; `git ls-files \| grep '\.env$'` → none (only `.env.example`); `grep -rn 'sk_test_\|whsec_' server/src client/src` → none. |
| 11 | API error for a thrown exception contains no stack trace | ✅ | `server/test/security.test.js` — response body has no stack frames; `middleware/errorHandler.js` logs full error server-side, returns only `{error:{code,message}}`. |
| 12 | Two browsers booking the same slot → one 409 | ✅ | `server/test/booking.test.js` — two concurrent identical bookings → exactly one succeeds, other 409 `SLOT_TAKEN` (transaction + partial unique index). |

## Additional hardening in place
- **Booking-flow rate limit** (T-070): `POST /appointments`, `/:id/cancel`,
  `/:id/reschedule` carry a 30/15min/IP limiter (`bookingLimiter`); verified in
  `authLimiter.test.js`.
- **Global** 300/15min limiter on `/api/v1`, `helmet`, exact-origin CORS with
  credentials, 50 kb JSON cap, `express-mongo-sanitize` (all in `app.js`).
- **Tokens**: 15-min access JWT (memory only) + rotating refresh JWT in an
  httpOnly/SameSite=Strict cookie with family revocation on replay
  (`auth.session.test.js`).

## Notes / manual-at-deploy items
- Items 5/6 use mocked or dummy-key Stripe in CI; re-verify end-to-end with live
  test keys via `stripe listen` (see README deployment section).
- Item 9's DevTools spot-check should be repeated once in the running app.
