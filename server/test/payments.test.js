import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach, vi } from 'vitest';
import request from 'supertest';

// Stripe stub for the success path. The FAILURE path (Stripe unconfigured/erroring
// → booking expired + 502) is covered in paymentsFail.test.js against the real
// lazy-config guard, avoiding a rejecting-spy that vitest flags as unhandled.
const createSession = vi.fn();
vi.mock('../src/utils/stripe.js', () => ({
  getStripe: () => ({ checkout: { sessions: { create: (...a) => createSession(...a) } } }),
}));

import { createApp } from '../src/app.js';
import { Service } from '../src/models/Service.js';
import { Provider } from '../src/models/Provider.js';
import { Appointment } from '../src/models/Appointment.js';
import { businessTimeToUtc, formatInBusinessTz, addMins } from '../src/utils/time.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';
import { makeCustomer, auth } from './helpers/auth.js';

const app = createApp();

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearDb);
beforeEach(() => createSession.mockReset());

async function seedBookable() {
  const service = await Service.create({ name: 'Checkup', durationMinutes: 30, price: 200000 });
  const provider = await Provider.create({
    name: 'Prov',
    services: [service._id],
    weeklyHours: Array.from({ length: 7 }, (_, d) => ({ weekday: d, start: '00:00', end: '23:30' })),
  });
  const dateStr = formatInBusinessTz(addMins(new Date(), 3 * 24 * 60), 'yyyy-MM-dd');
  const start = businessTimeToUtc(dateStr, '09:00').toISOString();
  return { service, provider, start };
}

describe('T-040 Stripe Checkout session on booking', () => {
  it('creates a session from the server-side price and returns checkoutUrl', async () => {
    createSession.mockResolvedValue({ id: 'cs_test_1', url: 'https://stripe.test/pay/1' });
    const { token } = await makeCustomer(app);
    const { service, provider, start } = await seedBookable();

    const res = await request(app)
      .post('/api/v1/appointments')
      .set(auth(token))
      .send({ providerId: String(provider._id), serviceId: String(service._id), start });

    expect(res.status).toBe(201);
    expect(res.body.checkoutUrl).toBe('https://stripe.test/pay/1');

    // Amount comes from priceAtBooking, not the client (SEC §5); metadata carries the id.
    const arg = createSession.mock.calls[0][0];
    expect(arg.line_items[0].price_data.unit_amount).toBe(200000);
    expect(arg.metadata.appointmentId).toBe(res.body.appointment._id);

    const stored = await Appointment.findById(res.body.appointment._id);
    expect(stored.stripeSessionId).toBe('cs_test_1');
  });
});
