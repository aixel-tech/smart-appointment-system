import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Service } from '../src/models/Service.js';
import { Provider } from '../src/models/Provider.js';
import { Appointment, STATUS } from '../src/models/Appointment.js';
import { businessTimeToUtc, formatInBusinessTz, addMins } from '../src/utils/time.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';
import { makeCustomer, auth } from './helpers/auth.js';

// NOTE: Stripe is deliberately NOT mocked here. The test env has no
// STRIPE_SECRET_KEY, so getStripe() throws its real lazy-config error — exactly
// the production failure path (T-040): the booking must expire and return 502.
const app = createApp();

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearDb);

describe('T-040 booking when Stripe cannot start a session', () => {
  it('expires the booking and returns 502 so the slot frees', async () => {
    const { token } = await makeCustomer(app);
    const service = await Service.create({ name: 'Checkup', durationMinutes: 30, price: 200000 });
    const provider = await Provider.create({
      name: 'Prov',
      services: [service._id],
      weeklyHours: Array.from({ length: 7 }, (_, d) => ({ weekday: d, start: '00:00', end: '23:30' })),
    });
    const dateStr = formatInBusinessTz(addMins(new Date(), 3 * 24 * 60), 'yyyy-MM-dd');
    const start = businessTimeToUtc(dateStr, '09:00').toISOString();

    const res = await request(app)
      .post('/api/v1/appointments')
      .set(auth(token))
      .send({ providerId: String(provider._id), serviceId: String(service._id), start });

    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('PAYMENT_INIT_FAILED');

    const appts = await Appointment.find({});
    expect(appts).toHaveLength(1);
    expect(appts[0].status).toBe(STATUS.EXPIRED);
  });
});
