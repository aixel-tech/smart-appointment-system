# Build Progress & Handoff Notes

Living handoff doc for the implementing agent. Read this after the five spec docs
to know exactly where the build stands and where to pick up. Update it as tickets
land. Canonical ticket status also lives as `[x]` checkboxes in
[05-Feature-Tickets.md](05-Feature-Tickets.md).

---

## Status at a glance

| Phase | Tickets | State |
|---|---|---|
| **P0 Foundation** | T-001, T-002, T-003 | ✅ **done, verified, committed** |
| **P1 Auth** | T-010 done · T-011–T-015 pending | 🔨 in progress |
| P2–P7 | — | not started |

**▶ NEXT TICKET: T-011** (refresh rotation + logout + `requireAuth`/`requireRole`).

Environment note: MongoDB, Stripe, and SMTP are **not** running in the build
sandbox. DB-dependent tickets are verified with `mongodb-memory-server` (already
wired). Stripe (P4) and email (P5) will be code-complete + unit-tested but need
the user's live keys for true end-to-end confirmation.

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

## ▶ Where to start next: T-011
`POST /auth/refresh` (rotation: verify refresh JWT from cookie → compare sha256 to
`user.refreshTokenHash` → on mismatch clear hash & reject/revoke family →
`issueTokens` to rotate), `POST /auth/logout` (clear cookie + null hash),
`requireAuth` middleware (verify access JWT, load `req.user`, reject inactive),
`requireRole('admin')` middleware. Then T-012 (auth rate limits 10/15min), T-013
(seed script), T-014 (`/me` profile, `.strict()` reject role/email), T-015 (FE auth
plumbing + pages). Building blocks already exist in `utils/tokens.js`
(`verifyRefreshToken`, `hashToken`, `REFRESH_COOKIE_NAME`) and
`services/auth.service.js` (`issueTokens`). You'll need `cookie-parser` (add dep)
to read the refresh cookie.
