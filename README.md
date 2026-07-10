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
