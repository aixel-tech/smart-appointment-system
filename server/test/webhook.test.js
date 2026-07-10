import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';

// Control Stripe signature verification / event parsing.
const constructEvent = vi.fn();
vi.mock('../src/utils/stripe.js', () => ({
  getStripe: () => ({ webhooks: { constructEvent: (...a) => constructEvent(...a) } }),
}));

import { createApp } from '../src/app.js';
import { Appointment, STATUS } from '../src/models/Appointment.js';
import { addMins } from '../src/utils/time.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';

const app = createApp();

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearDb);
beforeEach(() => constructEvent.mockReset());

const ids = () => ({
  customer: new mongoose.Types.ObjectId(),
  provider: new mongoose.Types.ObjectId(),
  service: new mongoose.Types.ObjectId(),
});

async function pendingAppt(overrides = {}) {
  const start = new Date('2026-08-01T09:00:00Z');
  return Appointment.create({
    ...ids(),
    start,
    end: addMins(start, 30),
    priceAtBooking: 200000,
    status: STATUS.PENDING,
    expiresAt: addMins(new Date(), 15),
    ...overrides,
  });
}

const completedEvent = (appointmentId) => ({
  type: 'checkout.session.completed',
  data: { object: { metadata: { appointmentId: String(appointmentId) } } },
});

function postWebhook() {
  return request(app)
    .post('/api/v1/webhooks/stripe')
    .set('Content-Type', 'application/json')
    .set('stripe-signature', 'test-sig')
    .send(JSON.stringify({ any: 'payload' }));
}

describe('POST /webhooks/stripe', () => {
  // Bad-signature rejection is covered in webhookSig.test.js against the real
  // Stripe verifier (a throwing mock is flagged as unhandled by vitest).
  it('confirms a pending booking on checkout.session.completed', async () => {
    const appt = await pendingAppt();
    constructEvent.mockReturnValue(completedEvent(appt._id));

    const res = await postWebhook();
    expect(res.status).toBe(200);

    const after = await Appointment.findById(appt._id);
    expect(after.status).toBe(STATUS.CONFIRMED);
    expect(after.paidAt).toBeTruthy();
    expect(after.expiresAt).toBeNull();
  });

  it('is idempotent — a replayed event does not change the confirmed booking', async () => {
    const appt = await pendingAppt();
    constructEvent.mockReturnValue(completedEvent(appt._id));

    await postWebhook();
    const firstPaidAt = (await Appointment.findById(appt._id)).paidAt.getTime();

    const replay = await postWebhook();
    expect(replay.status).toBe(200);
    const after = await Appointment.findById(appt._id);
    expect(after.status).toBe(STATUS.CONFIRMED);
    expect(after.paidAt.getTime()).toBe(firstPaidAt); // unchanged
  });

  it('confirms an expired booking that was paid late when the slot is still free', async () => {
    const appt = await pendingAppt({ status: STATUS.EXPIRED, expiresAt: null });
    constructEvent.mockReturnValue(completedEvent(appt._id));

    await postWebhook();
    const after = await Appointment.findById(appt._id);
    expect(after.status).toBe(STATUS.CONFIRMED);
  });

  it('leaves an expired booking expired when the slot was taken (manual refund)', async () => {
    const shared = ids();
    const start = new Date('2026-08-01T09:00:00Z');
    const expired = await Appointment.create({
      ...shared,
      start,
      end: addMins(start, 30),
      priceAtBooking: 200000,
      status: STATUS.EXPIRED,
      expiresAt: null,
    });
    // Another live booking now holds the same provider+slot.
    await Appointment.create({
      customer: new mongoose.Types.ObjectId(),
      provider: shared.provider,
      service: shared.service,
      start,
      end: addMins(start, 30),
      priceAtBooking: 200000,
      status: STATUS.CONFIRMED,
    });
    constructEvent.mockReturnValue(completedEvent(expired._id));

    const res = await postWebhook();
    expect(res.status).toBe(200);
    const after = await Appointment.findById(expired._id);
    expect(after.status).toBe(STATUS.EXPIRED); // flagged for manual refund, not double-booked
  });
});
