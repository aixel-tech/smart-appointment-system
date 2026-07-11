import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';
import { makeCustomer, auth } from './helpers/auth.js';

// Evidence for SEC §9 checklist items that aren't covered by feature suites.
const app = createApp();

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearDb);

describe('SEC §9 — injection & tampering', () => {
  it('treats a NoSQL operator in login as invalid input, not a query (item 8)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: { $gt: '' }, password: 'whatever12' });
    // mongo-sanitize strips $gt; Zod then rejects the non-string email → 400.
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a client-supplied price on booking (item 4 — server snapshot only)', async () => {
    const { token } = await makeCustomer(app);
    const res = await request(app)
      .post('/api/v1/appointments')
      .set(auth(token))
      .send({
        providerId: '507f1f77bcf86cd799439011',
        serviceId: '507f1f77bcf86cd799439012',
        start: '2026-08-01T09:00:00.000Z',
        price: 1, // tampered — must be rejected by the strict schema
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('does not leak a stack trace on a thrown error (item 11)', async () => {
    // A malformed ObjectId param would cast-error; our schema rejects it as 400
    // with a clean envelope and no stack.
    const { token } = await makeCustomer(app);
    const res = await request(app)
      .post('/api/v1/appointments/not-an-id/cancel')
      .set(auth(token));
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
    expect(JSON.stringify(res.body)).not.toMatch(/at .*\(/); // no stack frames
  });
});
