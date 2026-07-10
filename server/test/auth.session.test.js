import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { requireAuth, requireRole } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';

const app = createApp();

// Minimal app exercising the RBAC middleware chain against a throwaway
// admin-only route (real /admin/* routes arrive in Phase 2).
const guardedApp = express();
guardedApp.get('/admin-only', requireAuth, requireRole('admin'), (req, res) =>
  res.json({ ok: true, role: req.user.role })
);
guardedApp.get('/me-check', requireAuth, (req, res) => res.json({ id: String(req.user._id) }));
guardedApp.use(errorHandler);

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearDb);

const validUser = {
  name: 'Sara Khan',
  email: 'sara@example.com',
  password: 'hunter2pass',
  phone: '03001234567',
};

// Register a fresh user and return { accessToken, cookie } for reuse.
async function registerAndLogin(overrides = {}) {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ ...validUser, ...overrides });
  return { accessToken: res.body.accessToken, cookie: res.headers['set-cookie'], user: res.body.user };
}

describe('POST /api/v1/auth/refresh', () => {
  it('rotates the token pair and returns a new access token + user', async () => {
    const { cookie } = await registerAndLogin();

    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.user.email).toBe(validUser.email);
    // A new refresh cookie is issued (rotation).
    const newCookie = res.headers['set-cookie']?.[0] ?? '';
    expect(newCookie).toMatch(/refreshToken=/);
    expect(newCookie).toMatch(/HttpOnly/i);
  });

  it('invalidates the old refresh token after rotation (single-use)', async () => {
    const { cookie } = await registerAndLogin();

    // First refresh succeeds and rotates the stored hash.
    const first = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);
    expect(first.status).toBe(200);

    // Re-presenting the ORIGINAL cookie now fails — its hash no longer matches.
    const replay = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);
    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe('INVALID_REFRESH');
  });

  it('revokes the whole family when a stale token is replayed', async () => {
    const { cookie } = await registerAndLogin();

    const rotated = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);
    const rotatedCookie = rotated.headers['set-cookie'];

    // Replaying the original (stale) token trips the theft guard, clearing the hash.
    await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);

    // Even the freshly-rotated token is now dead — the family was revoked.
    const afterRevoke = await request(app).post('/api/v1/auth/refresh').set('Cookie', rotatedCookie);
    expect(afterRevoke.status).toBe(401);

    const inDb = await User.findOne({ email: validUser.email }).select('+refreshTokenHash');
    expect(inDb.refreshTokenHash).toBeNull();
  });

  it('rejects a missing refresh cookie with 401', async () => {
    const res = await request(app).post('/api/v1/auth/refresh');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_REFRESH');
  });
});

describe('POST /api/v1/auth/logout', () => {
  it('clears the cookie, nulls the stored hash, and kills the refresh token', async () => {
    const { cookie } = await registerAndLogin();

    const res = await request(app).post('/api/v1/auth/logout').set('Cookie', cookie);
    expect(res.status).toBe(204);

    const inDb = await User.findOne({ email: validUser.email }).select('+refreshTokenHash');
    expect(inDb.refreshTokenHash).toBeNull();

    // The old cookie can no longer be exchanged.
    const after = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);
    expect(after.status).toBe(401);
  });
});

describe('requireAuth / requireRole middleware', () => {
  it('rejects requests without a Bearer token (401)', async () => {
    const res = await request(guardedApp).get('/me-check');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects a garbage token (401)', async () => {
    const res = await request(guardedApp).get('/me-check').set('Authorization', 'Bearer not-a-jwt');
    expect(res.status).toBe(401);
  });

  it('allows a valid access token through requireAuth', async () => {
    const { accessToken } = await registerAndLogin();
    const res = await request(guardedApp)
      .get('/me-check')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBeTruthy();
  });

  it('returns 403 when a customer token hits an admin-guarded route', async () => {
    const { accessToken } = await registerAndLogin();
    const res = await request(guardedApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects an inactive user even with a valid token (401)', async () => {
    const { accessToken } = await registerAndLogin();
    await User.updateOne({ email: validUser.email }, { isActive: false });

    const res = await request(guardedApp)
      .get('/me-check')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(401);
  });
});
