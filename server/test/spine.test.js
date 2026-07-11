import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import request from 'supertest';

// Mock Stripe for the whole spine: checkout session creation on booking, and
// webhook verification that trusts the posted payload (so we can drive a
// "mock-signed" event). Real signature rejection is covered in webhookSig.test.js.
vi.mock('../src/utils/stripe.js', () => ({
  getStripe: () => ({
    checkout: {
      sessions: { create: async () => ({ id: 'cs_spine', url: 'https://stripe.test/spine' }) },
    },
    webhooks: { constructEvent: (raw) => JSON.parse(raw.toString()) },
  }),
}));

import { createApp } from '../src/app.js';
import { Service } from '../src/models/Service.js';
import { Provider } from '../src/models/Provider.js';
import { businessTimeToUtc, formatInBusinessTz, addMins } from '../src/utils/time.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';
import { makeCustomer, auth } from './helpers/auth.js';

const app = createApp();

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearDb);

describe('API spine: register → book → webhook → mine → cancel → freed slot', () => {
  it('runs the full customer happy path', async () => {
    // Register + implicit login (returns access token).
    const { token } = await makeCustomer(app);

    // Bookable service + provider (open all week).
    const service = await Service.create({ name: 'Checkup', durationMinutes: 30, price: 200000 });
    const provider = await Provider.create({
      name: 'Dr. Ahmed',
      services: [service._id],
      weeklyHours: Array.from({ length: 7 }, (_, d) => ({ weekday: d, start: '00:00', end: '23:30' })),
    });

    // A slot 3 days out (future, within horizon, and >24h so cancel is allowed).
    const dateStr = formatInBusinessTz(addMins(new Date(), 3 * 24 * 60), 'yyyy-MM-dd');
    const startIso = businessTimeToUtc(dateStr, '09:00').toISOString();

    // 1) Book → pending_payment + Stripe checkout URL.
    const booked = await request(app)
      .post('/api/v1/appointments')
      .set(auth(token))
      .send({ providerId: String(provider._id), serviceId: String(service._id), start: startIso });
    expect(booked.status).toBe(201);
    expect(booked.body.checkoutUrl).toBe('https://stripe.test/spine');
    const appointmentId = booked.body.appointment._id;
    expect(booked.body.appointment.status).toBe('pending_payment');

    // 2) The slot is now occupied in availability.
    const availBusy = await request(app).get(
      `/api/v1/availability?providerId=${provider._id}&serviceId=${service._id}&date=${dateStr}`
    );
    expect(availBusy.body.slots).not.toContain(startIso);

    // 3) Mock-signed webhook confirms the booking.
    const webhook = await request(app)
      .post('/api/v1/webhooks/stripe')
      .set('Content-Type', 'application/json')
      .set('stripe-signature', 'mock')
      .send(
        JSON.stringify({
          type: 'checkout.session.completed',
          data: { object: { metadata: { appointmentId } } },
        })
      );
    expect(webhook.status).toBe(200);

    // 4) It appears in the customer's upcoming list as confirmed.
    const mine = await request(app).get('/api/v1/appointments/mine?scope=upcoming').set(auth(token));
    expect(mine.status).toBe(200);
    const found = mine.body.appointments.find((a) => a._id === appointmentId);
    expect(found.status).toBe('confirmed');

    // 5) Cancel it.
    const cancelled = await request(app)
      .post(`/api/v1/appointments/${appointmentId}/cancel`)
      .set(auth(token));
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.appointment.status).toBe('cancelled');

    // 6) The slot is free again.
    const availFree = await request(app).get(
      `/api/v1/availability?providerId=${provider._id}&serviceId=${service._id}&date=${dateStr}`
    );
    expect(availFree.body.slots).toContain(startIso);
  });
});
