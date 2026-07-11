import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { makeAuthLimiter, makeBookingLimiter } from '../src/middleware/rateLimit.js';

// The mounted authLimiter is inert under NODE_ENV=test (so it can't poison the
// shared-process auth suites); here we drive a fresh live instance to prove the
// real 10/15min behaviour and the 429 envelope (T-012 AC, SEC §7).
function makeApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.post('/attempt', makeAuthLimiter(), (req, res) => res.json({ ok: true }));
  return app;
}

describe('authLimiter (10 / 15 min / IP)', () => {
  it('allows 10 attempts then 429s the 11th with the standard envelope', async () => {
    const app = makeApp();

    for (let i = 0; i < 10; i++) {
      const res = await request(app).post('/attempt');
      expect(res.status).toBe(200);
    }

    const blocked = await request(app).post('/attempt');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
    expect(blocked.body.error.message).toMatch(/too many/i);
  });
});

describe('bookingLimiter (30 / 15 min / IP)', () => {
  it('allows 30 requests then 429s the 31st', async () => {
    const app = express();
    app.set('trust proxy', 1);
    app.post('/book', makeBookingLimiter(), (req, res) => res.json({ ok: true }));

    for (let i = 0; i < 30; i++) {
      const res = await request(app).post('/book');
      expect(res.status).toBe(200);
    }
    const blocked = await request(app).post('/book');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });
});
