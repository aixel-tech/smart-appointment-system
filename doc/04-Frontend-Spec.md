# Frontend Specification
## Smart Appointment Scheduling & Management System — MVP

Companion to [01-PRD.md](01-PRD.md) (flows, business rules) and [02-Technical-Architecture.md](02-Technical-Architecture.md) (stack, API). This document is the build spec for the React client.

---

## 1. Stack & Conventions

- **React 18 + Vite**, JavaScript (not TypeScript — MVP speed; **Decision FE-01**), **Tailwind CSS**, **React Router v6**, **TanStack React Query** for all server state, **Axios** instance in `src/api/client.js` with the auth/refresh interceptor (Security doc §2.2), **react-hook-form + Zod** for forms, **date-fns + date-fns-tz** for time display, **Recharts** for the one admin chart.
- **No Redux** (**Decision FE-02**): server state lives in React Query; the only global client state is the auth session (`AuthContext`: `{ user, accessToken }`).
- All API calls go through typed wrapper functions in `src/api/` (e.g. `getAvailability(providerId, serviceId, date)`) — components never call axios directly.
- All displayed times use `formatInBusinessTz()` from `src/lib/time.js` (PRD D-09). Never raw `toLocaleString()`.
- Currency shown as `Rs 2,000` via one `formatPrice()` helper.

## 2. Design System (Tailwind tokens)

Deliberately minimal — a clean "clinic" look that demos well.

| Token | Value | Usage |
|---|---|---|
| `primary` | `#0F766E` (teal-700) | Buttons, links, active states |
| `primary-dark` | `#115E59` | Hover |
| Surface | white cards on `#F8FAFC` (slate-50) page background | |
| Text | slate-900 headings / slate-600 body / slate-400 muted | |
| Danger | red-600; Success: green-600; Warning: amber-500 | Status + toasts |
| Radius | `rounded-xl` cards, `rounded-lg` inputs/buttons | |
| Shadow | `shadow-sm` cards; no heavy shadows | |
| Font | Inter (Google Fonts), fallback system-ui | |
| Spacing | Tailwind default scale; page container `max-w-6xl mx-auto px-4` | |

**Status badge colors** (used everywhere a booking appears):
`confirmed` green, `pending_payment` amber, `completed` slate, `cancelled` red, `no_show` orange, `expired` slate-400.

Responsive: mobile-first; breakpoints `sm 640 / md 768 / lg 1024`. The booking flow must be fully usable at 360 px. Admin tables collapse to stacked cards below `md`.

## 3. Route Map

| Path | Page | Guard |
|---|---|---|
| `/` | Landing + service list | public |
| `/book` | Booking wizard (steps in query/state) | public until confirm step → requires login |
| `/booking/success?appointmentId=` | Payment result (polls status) | customer |
| `/booking/cancelled` | Checkout abandoned | customer |
| `/login`, `/register` | Auth forms | public (redirect away if logged in) |
| `/appointments` | My appointments (upcoming/past tabs) | customer |
| `/profile` | Profile edit | customer |
| `/admin` | Dashboard (stats + today) | admin |
| `/admin/appointments` | Bookings table + filters | admin |
| `/admin/services` | Services CRUD | admin |
| `/admin/providers` | Providers CRUD + hours editor | admin |
| `/admin/blocks` | Blocked-time management | admin |
| `*` | 404 | public |

Guards: `<RequireAuth role?>` wrapper — unauthenticated → `/login?next=<path>` (returned to after login); wrong role → 403 page. Admin routes render inside `AdminLayout` (sidebar); public/customer inside `MainLayout` (top navbar).

## 4. Shared Components

| Component | Notes |
|---|---|
| `Button` | variants: primary / secondary / danger / ghost; `loading` prop shows spinner + disables (prevents double-submit) |
| `Input`, `Select`, `FormField` | label + error message slot, wired to react-hook-form |
| `Card`, `Modal`, `ConfirmDialog` | ConfirmDialog for every destructive action (cancel booking, deactivate service) |
| `StatusBadge` | maps status → color per §2 |
| `Spinner`, `PageLoader`, `EmptyState` | EmptyState takes icon + message + optional CTA |
| `Toast` | react-hot-toast; success/error feedback for every mutation |
| `ErrorBoundary` | top-level; friendly "something went wrong" + reload |

**Every React Query screen handles three states**: loading (skeleton or spinner), error (message + retry button), empty (EmptyState). No blank screens.

## 5. Customer Flows (the demo-critical UI)

### 5.1 Landing (`/`)
Hero (business name, tagline, "Book an appointment" CTA) → grid of `ServiceCard`s (name, duration, price, "Book" button → `/book?serviceId=`). Data: `GET /services`.

### 5.2 Booking wizard (`/book`) — one page, four steps
Stepper header: **Service → Provider → Date & time → Confirm**. State held in component (or URL params for deep-linking from ServiceCard).

1. **Service** — card list, preselected if `?serviceId=`.
2. **Provider** — providers offering that service (`GET /providers?serviceId=`) + an **"Any provider"** option (**Decision FE-03**: "Any" fetches availability for all listed providers, merges slots, and on selection books the specific provider whose slot was chosen — the slot chip shows the provider name in this mode).
3. **Date & time** — 14-day horizontal date strip (today +) → slot chips grid for the chosen day (`GET /availability`). Empty day: "No free slots — try another day." Slots refetch on window focus (keeps them honest).
4. **Confirm** — summary card (service, provider, date/time in business TZ, price). If not logged in: inline prompt → `/login?next=/book?...` preserving selections via URL params. Button **"Confirm & pay"** → `POST /appointments` → on 201, `window.location = checkoutUrl` (Stripe). On **409 SLOT_TAKEN**: toast "That slot was just taken", auto-return to step 3 with slots refetched — this is the two-browser demo moment; it must look graceful.

### 5.3 Payment result
- `/booking/success` — polls `GET /appointments/mine` (or a by-id endpoint) every 2 s up to 30 s for status `confirmed`. Shows: spinner "Confirming your payment…" → success check + booking summary + "View my appointments". If still pending after 30 s: reassuring message ("Payment is processing — you'll receive an email confirmation"). Never claims success before the webhook lands (Security doc §5).
- `/booking/cancelled` — "Payment not completed. Your slot is held for 15 minutes." + Retry (back to Stripe URL if still valid) / choose another slot.

### 5.4 My appointments (`/appointments`)
Tabs **Upcoming / Past**. `AppointmentCard`: service, provider, date/time, price, StatusBadge, actions:
- **Cancel** — enabled only if `confirmed` and > 24 h away (compute client-side from `start`; server re-enforces). Disabled state shows tooltip "Cancellations close 24 h before your appointment." ConfirmDialog → `POST /appointments/:id/cancel` → toast + refetch.
- **Reschedule** — same 24 h rule; opens a modal reusing the step-3 date/slot picker (same component, `providerId`/`serviceId` fixed) → `POST /appointments/:id/reschedule`.

Past tab shows `completed` / `no_show` / `cancelled` items, no actions.

### 5.5 Auth pages
Standard centered card forms. Register: name, email, password, phone (optional). Login: email, password. Zod client-side validation mirrors server schemas; server field errors mapped back onto fields; generic auth failure shown as form-level error. On success: store token in context, honor `?next=`.

## 6. Admin UI

### 6.1 Dashboard (`/admin`)
- Three `StatCard`s: **Today's appointments**, **This week's bookings**, **Revenue this month** — from `GET /admin/stats`.
- **Bookings — last 30 days**: Recharts bar chart (bookings/day) with a revenue line overlay. Keep to one chart (**Decision FE-04**).
- **Today's schedule**: compact list (time, customer, service, provider, badge). React Query `refetchInterval: 5000` + refetch-on-focus — this satisfies PRD success criterion 2 live on stage.

### 6.2 Appointments (`/admin/appointments`)
Filter bar: date range (default: today → +7 d), provider select, status select. Paginated table: date/time, customer (name, email), service, provider, price, StatusBadge, actions menu:
- **Cancel** (any future `confirmed`; ConfirmDialog; customer gets email)
- **Mark completed / no-show** (past `confirmed` only)

### 6.3 Services (`/admin/services`)
Table + "New service" modal form: name, description, duration (select: 30/60/90/120 — BR-1 enforced by the select), price. Active toggle with ConfirmDialog on deactivate ("Existing bookings are kept; new bookings disabled.").

### 6.4 Providers (`/admin/providers`)
Table + create/edit modal: name, title, photo URL, services (multi-checkbox), and the **WeeklyHoursEditor** — one row per weekday: enabled checkbox + start/end `<select>`s in 30-min steps; validation start < end. Active toggle as with services.

### 6.5 Blocks (`/admin/blocks`)
Simple list (provider, start, end, reason) + create form (provider select, date, start/end time, reason) + delete. No calendar UI (**Decision FE-05** — list view is enough for MVP).

## 7. Error & Session UX

- Axios interceptor: on 401 → one silent refresh → retry; on second 401 → clear session, redirect `/login` with toast "Session expired, please log in again."
- API error envelope `{error:{code,message}}` → toast the `message`; special-cased codes: `SLOT_TAKEN` (§5.2 step 4 behavior), `CANCEL_WINDOW_PASSED` (explanatory toast).
- Network failure → toast "Can't reach the server" + React Query retry.
- All mutation buttons use `Button loading` — no double submits anywhere.

## 8. Frontend Decision Log

| ID | Decision | Why |
|---|---|---|
| FE-01 | JavaScript, not TypeScript | Team familiarity + MVP speed; Zod gives runtime safety at the API edge |
| FE-02 | React Query + AuthContext, no Redux | Server state ≠ client state; almost no client state exists |
| FE-03 | "Any provider" merges availability client-side | Big UX win, zero backend change |
| FE-04 | One dashboard chart (Recharts) | Meets "data visualization" objective without dashboard sprawl |
| FE-05 | Blocks as list, not calendar | Calendar UIs are a time sink; list meets the requirement |
| FE-06 | Booking wizard on one route with steps | Simplest state handling; selections survive login redirect via URL params |

## 9. Page-by-Page Acceptance Checklist (demo script order)

1. Landing loads with seeded services on mobile viewport (360 px) — no horizontal scroll.
2. Full booking: service → provider → slot → login redirect keeps selections → confirm → Stripe test card → success page confirms → email received.
3. Two-browser race: browser B gets the graceful 409 toast + refreshed slots.
4. My appointments shows the new booking; cancel disabled for a <24 h seeded booking, enabled for a far one; cancelling emails + updates badge.
5. Admin dashboard shows the new booking within 5 s (interval refetch) and stats/chart render.
6. Admin creates a service + provider with hours; new provider becomes bookable immediately.
7. Admin blocks a lunch hour; those slots vanish from the customer picker.
8. Session expiry path: delete cookie → next action redirects to login gracefully.
