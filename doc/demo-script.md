# FYP Demo Script

A ~10-minute walkthrough for the defense, following the acceptance order in
[04-Frontend-Spec.md](04-Frontend-Spec.md) §9. A teammate should be able to run
this end to end from this document alone.

## 0. Pre-flight (do 5–10 min before)

- [ ] API up (Render free tier sleeps — open it early or keep-alive ping).
- [ ] `npm run seed` has been run against the demo DB (presentable data).
- [ ] `stripe listen --forward-to <api>/api/v1/webhooks/stripe` running (local),
      or the Stripe dashboard webhook points at the deployed API.
- [ ] Demo mode for reminders: set `REMINDER_OFFSET_MINUTES=2` in the API env so
      the reminder job fires within minutes instead of 24 h.
- [ ] Two browsers ready (e.g. normal + incognito) for the race demo.
- [ ] Test card `4242 4242 4242 4242`, any future expiry, any CVC.

**Accounts (from the seed):**
- Admin: `ADMIN_EMAIL` / `ADMIN_PASSWORD` (from env).
- Customer: `customer@demo.test` / `demopass123` (or register a fresh one live).

---

## 1. Landing on mobile (FE §9.1)
Open `/` at a 360 px viewport (DevTools device toolbar). Show the hero and the
seeded services grid — **no horizontal scroll**.

## 2. Full booking through Stripe (FE §9.2)
1. Click a service → wizard opens on **Provider** with the service preselected.
2. Pick **Any provider** → show merged slots (each chip tagged with a provider).
3. Pick a date and slot → **Confirm** step shows the summary.
4. If logged out: click **Log in to continue** → after login you return to the
   wizard with selections intact (URL-preserved). Pick the slot again → confirm.
5. **Confirm & pay** → redirected to Stripe Checkout. Pay with `4242…`.
6. Land on `/booking/success` — it shows "Confirming your payment…", then flips
   to **Booking confirmed** once the webhook lands (it never claims success
   early). A confirmation email is sent.

## 3. Two-browser race (FE §9.3) — success criterion 3
1. In both browsers, take the **same** service/provider/slot to the Confirm step.
2. Click **Confirm & pay** in both as close together as possible.
3. One proceeds to Stripe; the other gets a graceful toast *"That slot was just
   taken — please pick another"* and drops back to the slot step with refreshed
   availability. The DB never double-books (partial unique index + transaction).

## 4. My appointments (FE §9.4)
1. As the customer, open **My appointments** → the new booking appears under
   **Upcoming**.
2. Show a booking **less than 24 h away** (seeded/created): its Cancel/Reschedule
   buttons are **disabled** with an explanatory tooltip.
3. On a booking **more than 24 h away**: **Cancel** → ConfirmDialog → status flips
   to cancelled, a cancellation email is sent, and the slot frees.

## 5. Admin dashboard live update (FE §9.5) — success criterion 2
1. Log in as admin → **Dashboard**: three stat cards + the 30-day chart render
   from seeded data.
2. With the dashboard open, complete a new booking in another browser.
3. Within ~5 s the **Today's schedule** list updates without a manual refresh
   (React Query `refetchInterval: 5000`).

## 6. Admin creates a service + provider (FE §9.6)
1. **Services** → New service (name, duration 30/60/90/120, price) → save.
2. **Providers** → New provider, assign services, set weekly hours in the
   30-min-step editor → save.
3. The new provider is immediately bookable in the customer wizard.

## 7. Admin blocks a lunch hour (FE §9.7)
1. **Blocked time** → add a block (provider, date, 13:00–14:00, "Lunch").
2. In the customer picker for that provider/date, the 13:00 and 13:30 slots have
   vanished.

## 8. Reminder email (success criterion 4)
With `REMINDER_OFFSET_MINUTES=2`, a confirmed booking a few minutes out gets a
reminder email on the next 15-min job tick (or trigger `sendReminders()`
manually). Show the received email. It is sent **once** per booking.

## 9. Session-expiry path (FE §9.8)
Delete the refresh cookie in DevTools → the next authenticated action triggers a
silent-refresh failure → redirect to `/login` with a "Session expired" toast, no
crash.

---

## Talking points if asked
- **No double-booking:** MongoDB transaction re-checks conflicts, and a partial
  unique index on `{provider, start}` over live statuses is the race backstop.
- **Payment integrity:** amount is the server-side `priceAtBooking` snapshot;
  bookings confirm **only** via a signature-verified webhook, never the redirect.
- **Token safety:** access token in memory (15 min); refresh token in an
  httpOnly, SameSite=Strict cookie with rotation + family revocation on replay.
- **Time zone:** everything stored in UTC, displayed in one business zone
  (Asia/Karachi) via a single formatter.
