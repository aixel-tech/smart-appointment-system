import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

// Shared 429 responder so every limiter emits the standard error envelope.
function rateLimited(message) {
  return (req, res) => {
    res.status(429).json({ error: { code: 'RATE_LIMITED', message } });
  };
}

// Factory for the credential-endpoint limiter: 10 / 15 min / IP (SEC §7) —
// throttles credential-stuffing and bot signups without blocking a forgetful
// human. Layered on top of the global 300/15min limiter in app.js. Exposed as a
// factory so tests can drive a fresh, isolated instance (express-rate-limit
// keeps its counter in-process, so instances must not be shared across suites).
export function makeAuthLimiter(options = {}) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    handler: rateLimited('Too many attempts. Please try again in a few minutes.'),
    ...options,
  });
}

// The instance mounted on the auth router. It is inert during automated tests
// (NODE_ENV==='test') so the many register/login calls across the shared-process
// suites don't trip a global counter; the dedicated T-012 test asserts the real
// behaviour against a live makeAuthLimiter() instance.
export const authLimiter = makeAuthLimiter({
  skip: () => env.NODE_ENV === 'test',
});

// Booking-flow limiter: 30 / 15 min / IP on create/cancel/reschedule (SEC §7,
// T-070). Same test-inert pattern as authLimiter.
export function makeBookingLimiter(options = {}) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    handler: rateLimited('Too many booking requests. Please slow down.'),
    ...options,
  });
}

export const bookingLimiter = makeBookingLimiter({
  skip: () => env.NODE_ENV === 'test',
});
