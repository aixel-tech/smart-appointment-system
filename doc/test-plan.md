# Test Plan — Fundamental Functionality

A short, focused checklist of the **core** behaviors that must work. Automated
tests live in `server/test/` — run them with `cd server && npm test`
(mongodb-memory-server, no external services needed). Items marked *manual* need
the app running with live Stripe/SMTP.

Legend: ✅ automated · 🖐️ manual smoke test

---

## 1. Auth & accounts
| # | Test | Expected | Verify |
|---|---|---|---|
| 1.1 | Register a new customer | 201, access token + refresh cookie, role `customer` | ✅ `auth.test.js` |
| 1.2 | Register with `role:"admin"` in body | Ignored — account stays `customer` | ✅ `auth.test.js` |
| 1.3 | Duplicate email / weak password | 409 / 400 | ✅ `auth.test.js` |
| 1.4 | Login wrong password **and** unknown email | Same generic 401 | ✅ `auth.test.js` |
| 1.5 | Refresh rotates token; old refresh token dies | New pair; reused old token → 401 | ✅ `auth.session.test.js` |
| 1.6 | Customer token on an admin route | 403 | ✅ `auth.session.test.js`, `services.test.js` |
| 1.7 | 11th login in 15 min | 429 | ✅ `authLimiter.test.js` |

## 2. Catalog (admin CRUD + public)
| # | Test | Expected | Verify |
|---|---|---|---|
| 2.1 | Admin creates/edits a service; bad duration | Created; 400 on non-30-multiple | ✅ `services.test.js` |
| 2.2 | Deactivated service | Hidden from public `GET /services`, shown to admin | ✅ `services.test.js` |
| 2.3 | Public providers query | Only active providers offering that service | ✅ `providers.test.js` |
| 2.4 | Invalid weekly hours (start ≥ end) | 400 | ✅ `providers.test.js` |

## 3. Availability & booking (the core)
| # | Test | Expected | Verify |
|---|---|---|---|
| 3.1 | Availability math | Slots inside hours; 90-min near close excluded; blocks/live bookings removed; past day empty | ✅ `availability.test.js` |
| 3.2 | **Two concurrent identical bookings** | Exactly one 201, the other 409 `SLOT_TAKEN` | ✅ `booking.test.js` (success criterion 3) |
| 3.3 | Booking validation | Unaligned / past / >60 days / outside hours → 400 | ✅ `booking.test.js` |
| 3.4 | Cancel < 24 h away | 403 `CANCEL_WINDOW_PASSED` | ✅ `appointment.test.js` |
| 3.5 | Cancel another user's booking | 404 (not 403) | ✅ `appointment.test.js` |
| 3.6 | Cancel frees the slot | Slot reappears in availability | ✅ `appointment.test.js` |
| 3.7 | Expiry job | `pending_payment` past `expiresAt` → `expired`, slot freed; idempotent | ✅ `expirePending.test.js` |

## 4. Payments
| # | Test | Expected | Verify |
|---|---|---|---|
| 4.1 | Booking creates a Checkout session | 201 + `checkoutUrl`; amount from `priceAtBooking` | ✅ `payments.test.js` |
| 4.2 | Stripe failure on booking | Booking `expired`, 502 | ✅ `paymentsFail.test.js` |
| 4.3 | Webhook confirms booking | `pending_payment` → `confirmed`, `paidAt` set | ✅ `webhook.test.js` |
| 4.4 | Duplicate / bad-signature webhook | Replay = no-op; forged signature → 400, unchanged | ✅ `webhook.test.js`, `webhookSig.test.js` |
| 4.5 | Full checkout with test card `4242…` | Redirect → pay → success page confirms | 🖐️ needs live Stripe test keys |

## 5. Notifications
| # | Test | Expected | Verify |
|---|---|---|---|
| 5.1 | Confirmation / cancellation emails dispatched | Correct recipient + subject | ✅ `email.test.js` |
| 5.2 | Reminder job (BR-6) | One reminder per booking; cancelled skipped; idempotent | ✅ `reminders.test.js` |
| 5.3 | SMTP outage | Request still succeeds (email skipped, logged) | ✅ implied by spine/appointment suites (SMTP unconfigured) |
| 5.4 | Emails actually arrive | Well-formed mail in inbox | 🖐️ needs live SMTP |

## 6. End-to-end & security
| # | Test | Expected | Verify |
|---|---|---|---|
| 6.1 | API spine | register → book → webhook → /mine → cancel → freed | ✅ `spine.test.js` |
| 6.2 | NoSQL injection in login (`$gt`) | 400, not a query | ✅ `security.test.js` |
| 6.3 | Tampered price on booking | Rejected; server snapshot used | ✅ `security.test.js` |
| 6.4 | Errors leak no stack trace | Clean `{error:{code,message}}` | ✅ `security.test.js` |
| 6.5 | Access token not in localStorage | Only in memory | 🖐️ DevTools spot-check (grep-clean in source) |

## 7. Frontend smoke (🖐️ with `npm run dev` + Mongo)
- [ ] Login survives a page refresh (silent refresh restores session).
- [ ] Session expiry (delete refresh cookie) → redirect to `/login` with toast.
- [ ] Booking wizard: service → provider (incl. "Any") → slot → confirm.
- [ ] Two browsers race the same slot → loser gets a graceful toast + refreshed slots.
- [ ] Admin dashboard reflects a new booking within ~5 s (no manual refresh).
- [ ] Landing usable at 360 px — no horizontal scroll.

---

**Quick run:** `cd server && npm test` → all ✅ items (currently **106 tests**).
Full manual walkthrough: [demo-script.md](demo-script.md). Security DoD:
[security-checklist-results.md](security-checklist-results.md).
