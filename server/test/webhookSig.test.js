import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { Appointment, STATUS } from '../src/models/Appointment.js';
import { addMins } from '../src/utils/time.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';

// Stripe is NOT mocked here: with real (dummy) keys, the real
// stripe.webhooks.constructEvent runs its offline crypto check and rejects a
// forged signature — the true SEC §5 verification path (T-041 AC).
const app = createApp();

beforeAll(async () => {
  await startTestDb();
  env.STRIPE_SECRET_KEY = 'sk_test_dummy';
  env.STRIPE_WEBHOOK_SECRET = 'whsec_dummy';
});
afterAll(async () => {
  await stopTestDb();
  env.STRIPE_SECRET_KEY = undefined;
  env.STRIPE_WEBHOOK_SECRET = undefined;
});
afterEach(clearDb);

describe('POST /webhooks/stripe — signature verification', () => {
  it('rejects a forged signature with 400 and no state change', async () => {
    const start = new Date('2026-08-01T09:00:00Z');
    const appt = await Appointment.create({
      customer: new mongoose.Types.ObjectId(),
      provider: new mongoose.Types.ObjectId(),
      service: new mongoose.Types.ObjectId(),
      start,
      end: addMins(start, 30),
      priceAtBooking: 200000,
      status: STATUS.PENDING,
      expiresAt: addMins(new Date(), 15),
    });

    const res = await request(app)
      .post('/api/v1/webhooks/stripe')
      .set('Content-Type', 'application/json')
      .set('stripe-signature', 't=123,v1=deadbeef') // forged
      .send(JSON.stringify({ type: 'checkout.session.completed', data: { object: {} } }));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_SIGNATURE');

    const after = await Appointment.findById(appt._id);
    expect(after.status).toBe(STATUS.PENDING);
  });
});
