# Product Requirements Document (PRD)
## Smart Appointment Scheduling & Management System — MVP

| | |
|---|---|
| **Project** | Smart Appointment Scheduling & Management System (Web) |
| **Team** | Ahmad Hassan, Wahaj Fatima, Yumna Afzal — BSIT FYP |
| **Version** | 1.0 (MVP scope) |
| **Status** | Approved for development |
| **Related docs** | [02-Technical-Architecture.md](02-Technical-Architecture.md), [03-Security-and-Access.md](03-Security-and-Access.md), [04-Frontend-Spec.md](04-Frontend-Spec.md), [05-Feature-Tickets.md](05-Feature-Tickets.md) |

---

## 1. Problem Statement

Small service-based businesses (clinics, salons, consultancy firms) rely on manual scheduling — phone calls, paper diaries, WhatsApp messages. This causes double-bookings, no-shows, wasted staff time, and no visibility into revenue. Existing SaaS tools (Calendly, Acuity) are subscription-priced, hard to customize, and poorly suited to local payment needs.

**Goal:** a self-hosted web application where customers book and pay for appointments online in real time, and the business owner manages services, staff availability, and bookings from a single dashboard.

## 2. Product Vision (MVP)

One business (e.g., a clinic) deploys this system. The system serves:

- **Customers** — browse services, see real-time availability, book a slot, pay online, receive email confirmation and a 24-hour reminder, and reschedule or cancel themselves.
- **Admin (business owner/staff)** — manage services, staff members ("providers") and their weekly availability, view and manage all bookings on a dashboard, and see basic revenue/booking stats.

> **Decision D-01 — Single-tenant.** The MVP serves exactly one business per deployment. Multi-tenant SaaS (many businesses signing up) is explicitly out of scope. This removes tenant isolation, subdomain routing, and per-tenant billing from the MVP.

> **Decision D-02 — Two login roles.** Only **Customer** and **Admin** accounts exist. Providers (staff members) are *data records* the admin manages — they do not log in. A provider self-service portal is a documented post-MVP feature. This halves the auth/permission surface.

## 3. Personas

| Persona | Description | Primary needs |
|---|---|---|
| **Sara (Customer)** | 28, books a dental checkup from her phone | See free slots without calling, pay online, get a reminder, cancel/reschedule without phoning |
| **Dr. Ahmed (Admin/Owner)** | Runs a 3-dentist clinic | See today's schedule at a glance, stop double-bookings, know monthly revenue, adjust staff hours |

## 4. MVP Scope

### 4.1 In scope

| # | Capability | Summary |
|---|---|---|
| F1 | **Auth & accounts** | Customer signup/login (email + password), admin login, JWT sessions, profile page |
| F2 | **Service catalog** | Admin CRUD for services (name, description, duration, price, active flag) |
| F3 | **Provider management** | Admin CRUD for providers (name, title, photo URL, services offered, weekly working hours, blocked time) |
| F4 | **Real-time availability** | Customer picks service → provider → date, sees only genuinely free slots computed from working hours minus existing bookings and blocks |
| F5 | **Booking engine** | Atomic slot booking — two users can never confirm the same slot; double-booking prevented at the database level |
| F6 | **Payments** | Stripe Checkout (test mode) — payment required to confirm a booking; unpaid bookings auto-expire |
| F7 | **Notifications** | Transactional email: booking confirmation, cancellation, reschedule; automated reminder email 24 h before the appointment |
| F8 | **Self-service changes** | Customer can cancel or reschedule up to 24 h before the appointment |
| F9 | **Admin dashboard** | Bookings list/calendar with filters, manual cancel, mark completed/no-show; stat cards (bookings today/this week, revenue this month) with a simple trend chart |
| F10 | **My appointments** | Customer sees upcoming and past bookings with status |

### 4.2 Out of scope (documented for FYP report as "future work")

| Item | Rationale |
|---|---|
| SMS notifications | Email covers the requirement; SMS gateways cost money and add a vendor. Post-MVP. (**Decision D-03**) |
| Google Calendar sync | OAuth verification + sync complexity is disproportionate for MVP. Post-MVP. (**Decision D-04**) |
| Provider self-login | See D-02 |
| Automated refunds | Cancellations mark the booking cancelled; refunds are handled manually in the Stripe dashboard. (**Decision D-05**) |
| Multi-language / multi-currency | Single locale (English), single currency (PKR displayed; Stripe test mode uses USD-equivalent test flow) |
| Native mobile app | Responsive web only |
| Python optimization service | Proposal mentioned optional Python scheduling logic — dropped; Node handles all logic. (**Decision D-06**) |
| Waitlists, recurring appointments, coupons | Nice-to-haves, not MVP |

## 5. User Stories & Acceptance Criteria

### Epic A — Accounts
- **US-A1** As a visitor, I can register with name, email, and password so I can book appointments.
  - AC: duplicate email rejected with clear message; password ≥ 8 chars; success logs me in and redirects to booking.
- **US-A2** As a returning user, I can log in and stay logged in across page refreshes.
  - AC: wrong credentials show a generic error; session survives refresh; logout clears the session.
- **US-A3** As a user, I can view and edit my profile (name, phone).

### Epic B — Browsing & Booking (Customer)
- **US-B1** As a customer, I can browse the list of services with duration and price.
- **US-B2** As a customer, I select a service, then a provider (or "any provider"), then a date, and see available time slots for that day.
  - AC: only slots inside provider working hours, not blocked, not already booked, and not in the past are shown; slots update if I change date/provider.
- **US-B3** As a customer, I confirm a slot and am taken to Stripe Checkout; on successful payment my booking is **confirmed** and I receive a confirmation email.
  - AC: booking record is created as `pending_payment` before redirect; webhook confirms it; if I abandon payment, the slot is released after 15 minutes. (**Decision D-07 — 15-minute payment hold**)
- **US-B4** As a customer, two of us cannot book the same slot — the second attempt gets a clear "slot no longer available" error and a refreshed slot list.
- **US-B5** As a customer, I can see my upcoming and past appointments with status (confirmed / completed / cancelled / no-show).
- **US-B6** As a customer, I can cancel a confirmed appointment more than 24 h away; inside 24 h the cancel button is disabled with an explanation.
- **US-B7** As a customer, I can reschedule (pick a new slot for the same service/provider) more than 24 h before; the old slot is freed, no extra payment needed.

### Epic C — Notifications
- **US-C1** As a customer, I receive an email confirmation immediately after a successful booking, containing service, provider, date/time, price, and a cancellation link.
- **US-C2** As a customer, I receive a reminder email ~24 h before my appointment.
  - AC: reminder is sent once per booking (idempotent); cancelled bookings never get reminders.
- **US-C3** As a customer, I receive an email when my booking is cancelled (by me or by admin) or rescheduled.

### Epic D — Admin
- **US-D1** As an admin, I log in to a dashboard showing today's appointments, bookings this week, and revenue this month.
- **US-D2** As an admin, I can create/edit/deactivate services.
  - AC: deactivating a service hides it from booking but preserves existing appointments.
- **US-D3** As an admin, I can create/edit providers, assign services to them, and set their weekly working hours (per weekday, e.g., Mon 09:00–17:00).
- **US-D4** As an admin, I can block time for a provider (e.g., holiday, lunch) so it never shows as available.
- **US-D5** As an admin, I can view all bookings in a filterable list (by date range, provider, status) and cancel any booking (customer gets an email).
- **US-D6** As an admin, I can mark past appointments **completed** or **no-show**.
- **US-D7** As an admin, I can see a simple chart of bookings and revenue over the last 30 days.

## 6. Success Criteria (from proposal — must be demonstrable at the FYP defense)

1. A client can book, pay (Stripe test card), and receive a confirmation email in **under 3 minutes** end to end.
2. The admin dashboard reflects a new booking within **5 seconds** of completion (on refresh or poll — no websockets required; **Decision D-08**: dashboard refetches on focus/interval via React Query, no realtime infra).
3. The system **provably prevents** two simultaneous bookings of the same slot (demonstrated with two browsers; enforced by a unique DB index — see Architecture doc §6).
4. Reminder emails are dispatched **24 h before** appointments (demonstrated with a shortened interval in demo mode).

## 7. Non-Functional Requirements

| Area | Requirement |
|---|---|
| Responsiveness | Usable on 360 px mobile up to desktop; booking flow fully mobile-friendly |
| Performance | Availability query < 500 ms for a day view; pages interactive < 3 s on normal broadband |
| Security | See [03-Security-and-Access.md](03-Security-and-Access.md) — hashed passwords, JWT, RBAC, validated input, verified Stripe webhooks |
| Reliability | Booking + payment flow safe against duplicate webhooks and double-submits (idempotent) |
| Time zone | All times stored in UTC; UI displays a single configured business time zone (`Asia/Karachi`). (**Decision D-09 — single business time zone**, no per-user TZ handling in MVP) |
| Data | Daily-granularity data is enough; no analytics warehouse; stats computed with MongoDB aggregations |

## 8. Business Rules (canonical — all docs defer to these)

| ID | Rule |
|---|---|
| BR-1 | Slot granularity is **30 minutes**; service durations must be multiples of 30 (30/60/90/120). (**Decision D-10**) |
| BR-2 | A booking is only **confirmed** after successful payment (Stripe webhook). |
| BR-3 | A `pending_payment` booking holds its slot for **15 minutes**, after which it expires and the slot frees automatically. |
| BR-4 | Customers may cancel or reschedule only **> 24 h** before start time. Admin can cancel anytime. |
| BR-5 | Bookings cannot be made in the past, and no more than **60 days** in advance. (**Decision D-11**) |
| BR-6 | One reminder email per booking, targeted at 24 h before start (sent by a job that runs every 15 min; anything in the 23–25 h window not yet reminded gets sent — idempotent via a `reminderSentAt` field). |
| BR-7 | Statuses: `pending_payment → confirmed → completed | no_show`; `pending_payment → expired`; `confirmed → cancelled`. No other transitions. |
| BR-8 | Deactivated services/providers stop appearing in booking flows but keep historical bookings intact (soft delete only — **Decision D-12**: nothing is hard-deleted). |

## 9. Decision Log (summary)

| ID | Decision | Why |
|---|---|---|
| D-01 | Single-tenant | MVP; removes tenant isolation complexity |
| D-02 | Customer + Admin roles only | Halves auth surface; providers are data |
| D-03 | Email only, no SMS | Free, sufficient for grading criteria |
| D-04 | No Google Calendar sync in MVP | OAuth complexity disproportionate |
| D-05 | Manual refunds via Stripe dashboard | Refund automation is post-MVP |
| D-06 | Drop Python service | One backend language; Node suffices |
| D-07 | 15-min payment hold on pending bookings | Prevents abandoned checkouts blocking slots |
| D-08 | Polling/refetch, no websockets | Meets the 5-second criterion without realtime infra |
| D-09 | Single business time zone, store UTC | Correctness without per-user TZ complexity |
| D-10 | 30-min slot granularity | Simple, predictable slot math |
| D-11 | 60-day booking horizon | Bounds availability computation |
| D-12 | Soft deletes everywhere | Preserves history/reporting integrity |
| D-13 | Stripe Checkout (hosted page), not custom card form | PCI burden avoided; fastest safe integration |
| D-14 | Nodemailer + SMTP (e.g., Brevo/Gmail app password) for email | Free tier, 10-line setup, easily swapped |
| D-15 | Deployment: Vercel (frontend) + Render (API) + MongoDB Atlas | Heroku free tier is gone; these have free tiers |
| D-16 | Admin account seeded via script/env, no admin signup UI | Prevents privilege-escalation-by-registration |

## 10. Glossary

- **Service** — a bookable offering (e.g., "Dental Checkup, 30 min, Rs 2000").
- **Provider** — a staff member who performs services and has working hours.
- **Slot** — a 30-min-aligned start time at which a service can begin for a provider.
- **Block** — an admin-created unavailability window for a provider.
- **Booking / Appointment** — a customer's reservation of a slot (used interchangeably).
