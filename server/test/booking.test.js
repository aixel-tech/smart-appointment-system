import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';

// POST /appointments now opens a Stripe Checkout session — stub it so the HTTP
// path doesn't need live keys (T-040).
vi.mock('../src/utils/stripe.js', () => ({
  getStripe: () => ({
    checkout: {
      sessions: {
        create: async () => ({ id: 'cs_test_stub', url: 'https://stripe.test/checkout' }),
      },
    },
  }),
}));

import { createApp } from '../src/app.js';
import { Service } from '../src/models/Service.js';
import { Provider } from '../src/models/Provider.js';
import { Appointment, STATUS } from '../src/models/Appointment.js';
import { createBooking } from '../src/services/booking.service.js';
import { businessTimeToUtc, formatInBusinessTz, weekdayOf, addMins } from '../src/utils/time.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';
import { makeCustomer, auth } from './helpers/auth.js';

const app = createApp();

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearDb);

const DATE = '2026-07-13';
const NOW = new Date('2026-07-12T00:00:00Z');
const WD = weekdayOf(DATE);

async function seed({ durationMinutes = 30 } = {}) {
  const service = await Service.create({ name: 'Svc', durationMinutes, price: 200000 });
  const provider = await Provider.create({
    name: 'Prov',
    services: [service._id],
    weeklyHours: [{ weekday: WD, start: '09:00', end: '17:00' }],
  });
  return { service, provider };
}

describe('createBooking — atomic slot booking (success criterion 3)', () => {
  it('two concurrent identical bookings → exactly one succeeds, one 409', async () => {
    const { service, provider } = await seed();
    const start = businessTimeToUtc(DATE, '09:00');
    const common = { providerId: provider._id, serviceId: service._id, start, now: NOW };

    const results = await Promise.allSettled([
      createBooking({ ...common, customerId: new mongoose.Types.ObjectId() }),
      createBooking({ ...common, customerId: new mongoose.Types.ObjectId() }),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason.code).toBe('SLOT_TAKEN');

    const live = await Appointment.countDocuments({ status: STATUS.PENDING });
    expect(live).toBe(1);
  });

  it('creates a pending_payment booking with a 15-min hold and price snapshot', async () => {
    const { service, provider } = await seed();
    const appt = await createBooking({
      customerId: new mongoose.Types.ObjectId(),
      providerId: provider._id,
      serviceId: service._id,
      start: businessTimeToUtc(DATE, '09:00'),
      now: NOW,
    });
    expect(appt.status).toBe(STATUS.PENDING);
    expect(appt.priceAtBooking).toBe(200000);
    expect(appt.expiresAt.toISOString()).toBe(addMins(NOW, 15).toISOString());
  });

  it('rejects unaligned, past, beyond-horizon, and outside-hours slots', async () => {
    const { service, provider } = await seed();
    const call = (start, now = NOW) =>
      createBooking({
        customerId: new mongoose.Types.ObjectId(),
        providerId: provider._id,
        serviceId: service._id,
        start,
        now,
      });

    const unaligned = new Date(businessTimeToUtc(DATE, '09:00').getTime() + 15 * 60000); // 09:15
    await expect(call(unaligned)).rejects.toMatchObject({ code: 'UNALIGNED_SLOT' });
    await expect(call(businessTimeToUtc('2026-07-01', '09:00'))).rejects.toMatchObject({ code: 'PAST_SLOT' });
    await expect(call(businessTimeToUtc('2026-11-01', '09:00'))).rejects.toMatchObject({ code: 'BEYOND_HORIZON' });
    await expect(call(businessTimeToUtc(DATE, '08:00'))).rejects.toMatchObject({ code: 'OUTSIDE_HOURS' });
  });

  it('rejects a provider that does not offer the service', async () => {
    const { provider } = await seed();
    const other = await Service.create({ name: 'Other', durationMinutes: 30, price: 100 });
    await expect(
      createBooking({
        customerId: new mongoose.Types.ObjectId(),
        providerId: provider._id,
        serviceId: other._id,
        start: businessTimeToUtc(DATE, '09:00'),
        now: NOW,
      })
    ).rejects.toMatchObject({ code: 'PROVIDER_SERVICE_MISMATCH' });
  });
});

describe('POST /appointments (HTTP)', () => {
  async function seedBookable() {
    const service = await Service.create({ name: 'Svc', durationMinutes: 30, price: 200000 });
    const provider = await Provider.create({
      name: 'Prov',
      services: [service._id],
      weeklyHours: Array.from({ length: 7 }, (_, d) => ({ weekday: d, start: '00:00', end: '23:30' })),
    });
    // 3 days out, aligned to 09:00 business time — future and within horizon.
    const dateStr = formatInBusinessTz(addMins(new Date(), 3 * 24 * 60), 'yyyy-MM-dd');
    const start = businessTimeToUtc(dateStr, '09:00').toISOString();
    return { service, provider, start };
  }

  it('requires authentication', async () => {
    const res = await request(app).post('/api/v1/appointments').send({});
    expect(res.status).toBe(401);
  });

  it('books a slot then 409s a duplicate', async () => {
    const { token } = await makeCustomer(app);
    const { service, provider, start } = await seedBookable();
    const body = { providerId: String(provider._id), serviceId: String(service._id), start };

    const first = await request(app).post('/api/v1/appointments').set(auth(token)).send(body);
    expect(first.status).toBe(201);
    expect(first.body.appointment.status).toBe(STATUS.PENDING);
    expect(first.body.checkoutUrl).toBe('https://stripe.test/checkout');

    const second = await request(app).post('/api/v1/appointments').set(auth(token)).send(body);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('SLOT_TAKEN');
  });
});
