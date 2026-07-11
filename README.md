# Smart Appointment Scheduling & Management System

MERN monorepo for a single-tenant appointment booking & management system.
See [`doc/`](doc/) for the full specification (PRD, architecture, security,
frontend spec, and the ticket backlog). Build proceeds ticket-by-ticket
starting at **T-001**.

```
smart-appointment-system/
├─ doc/       # planning & specification documents
├─ server/    # Express + Mongoose API (Node 20+)
└─ client/    # React 18 + Vite + Tailwind SPA
```

## Prerequisites

- Node.js 20+ and npm
- MongoDB 7 (local replica set or MongoDB Atlas — transactions require a replica set)

## Setup

Install dependencies in each package:

```bash
cd server && npm install
cd ../client && npm install
```

Copy the env templates and fill them in:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

## Running (development)

In two terminals:

```bash
# terminal 1 — API on http://localhost:4000
cd server && npm run dev

# terminal 2 — client on http://localhost:5173
cd client && npm run dev
```

Health check: `GET http://localhost:4000/api/v1/health` → `{"status":"ok"}`.

## Seed demo data

With the API's `.env` configured (incl. `ADMIN_EMAIL` / `ADMIN_PASSWORD`) and
MongoDB reachable:

```bash
cd server && npm run seed
```

Idempotent (safe to re-run). Creates the admin (the **only** way an admin is
made — PRD D-16), a demo customer (`customer@demo.test` / `demopass123`), 4
services, 3 providers with Mon–Sat hours, and a few past/future appointments so
the admin dashboard has data.

## Stripe webhooks (local)

Payments confirm bookings **only** via a signature-verified webhook. Forward
Stripe events to the local API with the Stripe CLI:

```bash
stripe listen --forward-to localhost:4000/api/v1/webhooks/stripe
```

Copy the `whsec_…` it prints into `STRIPE_WEBHOOK_SECRET`. Pay with test card
`4242 4242 4242 4242`, any future expiry/CVC.

## Testing

```bash
cd server && npm test     # Vitest + mongodb-memory-server (replica set)
```

The suite includes the concurrent double-booking proof (PRD success criterion 3)
and the end-to-end API spine. First run downloads the in-memory mongod binary.

## Deployment

Free-tier stack (PRD D-15): **MongoDB Atlas** + **Render** (API) + **Vercel**
(client). All secrets are entered in the provider dashboards — never committed.

1. **MongoDB Atlas** — create an M0 cluster (provides a replica set, required for
   transactions). Add a dedicated DB user and allow Render's egress IPs. Copy the
   SRV connection string → `MONGODB_URI`.
2. **Render (API)** — new Web Service from `server/`:
   - Build: `npm install` · Start: `npm start` · Health check path: `/api/v1/health`.
   - Env: `NODE_ENV=production`, `MONGODB_URI`, `JWT_ACCESS_SECRET`,
     `JWT_REFRESH_SECRET` (32+ random bytes each), `CLIENT_URL` (the Vercel URL),
     `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SMTP_*`, `MAIL_FROM`,
     `BUSINESS_TIMEZONE`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
   - Note: the free tier sleeps when idle — open the app ~5 min before a demo or
     add a keep-alive pinger.
3. **Vercel (client)** — import `client/`; set `VITE_API_URL` to the Render API
   base (`https://<api>.onrender.com/api/v1`). Build: `npm run build`, output `dist`.
4. **Stripe** — dashboard → Webhooks → add endpoint
   `https://<api>.onrender.com/api/v1/webhooks/stripe`, event
   `checkout.session.completed`; copy the new `whsec_…` into Render.
5. **Email (Brevo or Gmail app password)** — set `SMTP_HOST/PORT/USER/PASS` and
   `MAIL_FROM` in Render (D-14).
6. Run `npm run seed` once against the production DB (locally with prod
   `MONGODB_URI`, or a Render one-off shell).

> **Live-key note:** Stripe and SMTP are exercised in tests with mocks / dummy
> keys. End-to-end payment and email require **your** test keys and SMTP creds in
> the environment above.
