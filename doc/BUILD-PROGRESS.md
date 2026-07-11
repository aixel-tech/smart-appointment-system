# Build Progress & Handoff Notes

Living handoff doc for the implementing agent. Read this after the five spec docs
to know exactly where the build stands and where to pick up. Update it as tickets
land. Canonical ticket status also lives as `[x]` checkboxes in
[05-Feature-Tickets.md](05-Feature-Tickets.md).

---

## Status at a glance

| Phase | Tickets | State |
|---|---|---|
| **P0 Foundation** | T-001–T-003 | ✅ done |
| **P1 Auth** | T-010–T-015 | ✅ done |
| **P2 Catalog** | T-020–T-025 | ✅ done |
| **P3 Booking engine** | T-030–T-034 | ✅ done |
| **P4 Payments** | T-040–T-043 | ✅ done (live Stripe keys needed for real e2e) |
| **P5 Notifications** | T-050–T-051 | ✅ done (live SMTP needed for real e2e) |
| **P6 UI completion** | T-060–T-064 | ✅ done |
| **P7 Hardening/Deploy/Demo** | T-070–T-073 | ✅ done (T-072 deploy = docs; needs your accounts) |

**🎉 ALL 35 TICKETS COMPLETE.** `cd server && npm test` → **106 passing**;
`cd client && npm run build` → clean.

Environment note: MongoDB/Stripe/SMTP were **not** running in the build sandbox.
DB-dependent tickets are verified with `mongodb-memory-server`. What still needs
the user's live credentials/environment for true end-to-end confirmation:
- **Stripe (P4):** code-complete + unit-tested with mocks/dummy keys. Needs your
  `sk_test_…` / `whsec_…` + `stripe listen` for a live checkout→webhook run.
- **Email (P5):** code-complete + unit-tested with a mocked mailer. Needs your
  SMTP creds; unconfigured SMTP safely no-ops (never fails a request).
- **Frontend live ACs:** builds clean; drive with `npm run dev` (both sides) +
  Mongo to confirm login-survives-refresh, the Stripe redirect round-trip, and
  the 5-second dashboard refetch in a real browser.
- **Deploy (T-072):** documented in the root README; execution needs your Atlas/
  Render/Vercel/Stripe/Brevo accounts.

---

## What's built and verified

### T-001 · Monorepo scaffold
- `server/` — Express 4, ESM (`"type":"module"`), `src/app.js` factory +
  `src/server.js` entry. `GET /api/v1/health` → `{status:'ok'}`.
- `client/` — Vite 5 + React 18 + Tailwind v3 (design tokens from FE §2 in
  `tailwind.config.js`: `primary` teal `#0F766E`/`primary-dark`, Inter font).
  Placeholder `App.jsx`. **Builds clean.**
- Root `README.md`, `.gitignore` (ignores `node_modules`, `.env*` but keeps
  `.env.example`), `.env.example` for both packages.
- Verified: server health 200; `npm run build` in client emits Tailwind CSS.

### T-002 · Env validation + Mongo connection
- `server/src/config/env.js` — Zod-validated env, **fail-fast**, lists missing
  keys and `process.exit(1)`. Required now: `MONGODB_URI`, `JWT_ACCESS_SECRET`,
  `JWT_REFRESH_SECRET` (≥32 chars), `CLIENT_URL`. Feature keys (Stripe/SMTP/admin)
  are **optional** and must be tightened to required in their tickets (T-040,
  T-050, T-013).
- `server/src/config/db.js` — `connectDb()` Mongoose connect, fail-fast on bad
  URI / unreachable host.
- Verified: missing var aborts boot listing keys; unreachable Mongo aborts clean.

### T-003 · Error envelope + middleware baseline
- `utils/ApiError.js` — typed error with `statusCode` + machine `code` + static
  helpers (`badRequest/unauthorized/forbidden/notFound/conflict`).
- `middleware/errorHandler.js` — `notFound` + central `errorHandler`. Emits
  `{error:{code,message}}` (plus `details` for validation), logs full error
  server-side, **never leaks stack/Mongoose internals**; unknown errors → generic
  500 `INTERNAL`.
- `middleware/validate.js` — `validate({body,query,params})`; parses each segment
  with Zod, **replaces** `req[seg]` with parsed data, collects field-level
  `details` → 400 `VALIDATION_ERROR`.
- `app.js` wires: `trust proxy`, per-request `req.id` + `X-Request-Id`, `helmet`,
  `cors({origin:CLIENT_URL,credentials:true})`, `morgan` (skipped when
  `NODE_ENV==='test'`), `express.json({limit:'50kb'})`, `express-mongo-sanitize`,
  global rate limit 300/15min on `/api/v1` → 429 `RATE_LIMITED`.
- Verified: thrown error → clean 500 (stack logged only); 404 envelope; `$gt`
  key stripped from body.

### T-010 · User model + register/login
- `models/User.js` — Arch §4.1. `passwordHash` + `refreshTokenHash` are
  `select:false` and stripped in `toJSON`. Unique lowercase email, `role` enum
  default `customer`, `isActive` default true, timestamps.
- `utils/tokens.js` — access JWT `15m` (`{role}`, `sub=userId`), refresh JWT
  `7d`, separate secrets, `hashToken` (sha256), `refreshCookieOptions()`
  (`httpOnly`, `secure` in prod only, `SameSite=Strict`, path `/api/v1/auth`,
  7-day maxAge). Exports `REFRESH_COOKIE_NAME`, `REFRESH_COOKIE_PATH`.
- `services/auth.service.js` — `registerUser` (bcrypt cost 12, role forced
  server-side, dup email → 409 `EMAIL_TAKEN` + E11000 backstop), `loginUser`
  (always-generic `INVALID_CREDENTIALS`, inactive-safe), `issueTokens(user,res)`
  (signs both, stores refresh **hash** on user, sets cookie, returns accessToken).
- `controllers/auth.controller.js`, `routes/auth.routes.js`
  (`POST /auth/register` → 201, `POST /auth/login` → 200), mounted at
  `/api/v1/auth` in `app.js`.
- `utils/asyncHandler.js` — wraps async handlers to funnel rejections to the
  error handler.
- Verified: **7 Vitest tests pass** — dup email 409, weak password 400,
  `role:admin` ignored (checked in response *and* DB), generic 401 for both wrong
  password and unknown email, secrets absent from responses, refresh cookie
  `HttpOnly`.

### T-011 · Refresh rotation + logout + requireAuth/requireRole
- `utils/tokens.js` — refresh tokens now carry a unique `jti` (guarantees each is
  a distinct string so rotation is genuinely single-use even within the same
  second); added `clearRefreshCookie(res)`.
- `services/auth.service.js` — `rotateRefreshToken(token,res)` (verify refresh
  JWT → match sha256 to `refreshTokenHash` → rotate via `issueTokens`; **any
  mismatch clears the stored hash to revoke the family** — theft/replay defence);
  `logoutUser(token,res)` (null the hash, clear cookie, best-effort).
- `middleware/auth.js` — `requireAuth` (verify access JWT, load `req.user`,
  reject inactive; generic 401) + `requireRole(...roles)` (403 on mismatch).
- `cookie-parser` added + mounted in `app.js`; `POST /auth/refresh` (200 new
  pair + user) and `POST /auth/logout` (204) wired.
- Verified: single-use rotation, family revocation on stale-token replay, logout
  invalidation, requireAuth 401 (no/bad token, inactive user), requireRole 403.

### T-012 · Auth rate limits
- `middleware/rateLimit.js` — `makeAuthLimiter()` factory (10/15min/IP, standard
  429 envelope). Mounted instance is **inert under `NODE_ENV=test`** so the
  shared-process suites can't trip a global counter; the T-012 test drives a live
  factory instance directly.
- Verified: 10 attempts pass, 11th → 429 `RATE_LIMITED`.

### T-013 · Seed script (PARTIAL — see caveat)
- `src/seeds/seed.js` + `npm run seed`: idempotent admin upsert from
  `ADMIN_EMAIL`/`ADMIN_PASSWORD` (never clobbers an existing password) + demo
  customer. `runSeed()` is connection-agnostic so it's unit-tested on the
  in-memory DB. Fails clearly if admin creds absent.
- **Deferred:** 4 services / 3 providers / appointments demo data — needs the
  Service/Provider/Appointment models (T-020, T-032). Marked slot in `seed.js`.
- Verified: seeded admin can log in via the API; demo customer created; re-run is
  a no-op (no duplicates).

### T-014 · Profile endpoints
- `GET /me` (returns `req.user`, secrets stripped) + `PATCH /me` (name/phone
  only) behind `requireAuth`, mounted at `/api/v1/me`. `updateProfileSchema` is
  `.strict()` → `role`/`email` rejected with 400 `VALIDATION_ERROR`.
- Verified: read/update work; `role` and `email` patches 400 and leave the DB
  unchanged; 401 without a token.

### T-015 · FE auth plumbing + pages
- `client/src/api/client.js` — axios instance; **access token in module memory
  only** (grep-confirmed: no localStorage/sessionStorage anywhere); request
  interceptor attaches Bearer; response interceptor does one de-duped silent
  `/auth/refresh` + retry on 401, clears session + toasts on hard failure; auth
  routes exempt from the refresh loop.
- `features/auth/AuthContext.jsx` — silent refresh on load restores the session
  from the refresh cookie; exposes `login/register/logout`. `RequireAuth` guard
  (`?next=`, `/403` on role mismatch).
- Pages: `/login`, `/register` (RHF + Zod mirroring server schemas, server
  field-errors mapped back, redirect-away-if-logged-in), `MainLayout` navbar,
  minimal `/` `/profile` `/403` `*` shells (fleshed out in T-043/T-064).
- `main.jsx` wires `QueryClientProvider` + `BrowserRouter` + `AuthProvider` +
  `Toaster`.
- Verified: `npm run build` clean (165 modules); no token in browser storage.
  **Live-browser ACs pending local run (needs Mongo + browser).**

---

## Test infrastructure (already set up)
- `server/vitest.config.js` — globals, node env, serial file execution, and an
  `env` block supplying fake `MONGODB_URI`/JWT secrets/`CLIENT_URL` so
  `config/env.js` passes at import time.
- `server/test/helpers/db.js` — `startTestDb`/`stopTestDb`/`clearDb` using
  **`MongoMemoryReplSet` (1-node replica set)** so Mongoose transactions work
  (needed for the T-032 race test). Reuse this everywhere.
- `server/test/auth.test.js` — the T-010 suite; use as the pattern for new
  suites (createApp + supertest + clearDb in afterEach).
- Run: `cd server && npm test`. First run downloads the mongod binary (~slow).
- **Current: 27 server tests pass** across `auth`, `auth.session`, `authLimiter`,
  `seed`, and `profile` suites.
- Note: `authLimiter` is skipped under `NODE_ENV=test` on the mounted routes (so
  it can't 429 unrelated suites); test it via the `makeAuthLimiter()` factory.

---

## Conventions established (follow these)
- **ESM everywhere** (`import`/`export`, `.js` extensions in imports).
- Controllers thin; logic in `services/` (Arch §3 rule). Wrap async handlers in
  `asyncHandler`. Throw `ApiError.*` for expected failures.
- Every route: `validate({...})` with Zod. `.strict()` schemas on mutation routes
  where unknown keys should be **rejected** (e.g. T-014 `/me`); register/login use
  default strip so `role` is silently ignored (T-010 AC) — role is always forced
  server-side regardless.
- Response envelope: success = plain JSON; error = `{error:{code,message[,details]}}`.
- Commits: **small, one concern each**, message prefixed with the ticket id, and
  ending with the `Co-Authored-By: Claude Opus 4.8` trailer (per global CLAUDE.md).
  Stage explicit paths — never `git add -A`.

## Known decisions / conflicts resolved
- **`role` in register body** (T-010 AC "ignored" vs SEC §4 `.strict()` "reject"):
  resolved as **strip+ignore on register** (201, forced `customer`), `.strict()`
  rejection reserved for other mutation routes (e.g. T-014). Documented in
  `schemas/auth.schema.js`.

---

## ▶ Where to start next: T-020 (Phase 2 — Catalog)
**T-020** Service + Provider + Block models (Arch §4.2–4.4): duration enum
{30,60,90,120} (BR-1), `weeklyHours` validation (HH:MM, start<end, weekday 0–6),
soft-delete `isActive` (D-12). Model-level validation is the AC — unit-test the
schema rejections. Then T-021 (services CRUD + public `GET /services`), T-022
(providers CRUD + public `GET /providers?serviceId=`), T-023 (blocks API), T-024
(FE AdminLayout + services page + the full shared-component library), T-025 (FE
providers + blocks pages).

Admin routes mount the whole router behind `requireAuth, requireRole('admin')`
(both live in `middleware/auth.js`) so RBAC can't be forgotten on a route.

**Also finish T-013:** once the Service/Provider/Appointment models exist, fill
the marked slot in `server/src/seeds/seed.js` with the 4 services / 3 providers
(+ weekly hours) / past-and-future appointments demo data and flip T-013 to `[x]`.
