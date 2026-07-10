import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import mongoose from 'mongoose';
import { Service } from '../src/models/Service.js';
import { Provider } from '../src/models/Provider.js';
import { Appointment, STATUS } from '../src/models/Appointment.js';
import { expirePending } from '../src/jobs/expirePending.js';
import { getAvailability } from '../src/services/availability.service.js';
import { businessTimeToUtc, weekdayOf, addMins } from '../src/utils/time.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearDb);

const DATE = '2026-07-13';
const NOW = new Date('2026-07-12T00:00:00Z');
const WD = weekdayOf(DATE);

async function pending({ expiresAt, provider, service, time = '09:00' }) {
  const start = businessTimeToUtc(DATE, time);
  return Appointment.create({
    customer: new mongoose.Types.ObjectId(),
    provider: provider._id,
    service: service._id,
    start,
    end: addMins(start, 30),
    priceAtBooking: 100000,
    status: STATUS.PENDING,
    expiresAt,
  });
}

describe('expirePending job (BR-3)', () => {
  it('expires holds past expiresAt and frees the slot', async () => {
    const service = await Service.create({ name: 'S', durationMinutes: 30, price: 100000 });
    const provider = await Provider.create({
      name: 'P',
      services: [service._id],
      weeklyHours: [{ weekday: WD, start: '09:00', end: '17:00' }],
    });
    const appt = await pending({ expiresAt: new Date(NOW.getTime() - 60000), provider, service });

    // Occupied before expiry.
    const before = await getAvailability({ providerId: provider._id, serviceId: service._id, date: DATE, now: NOW });
    expect(before.slots).not.toContain(appt.start.toISOString());

    const count = await expirePending(NOW);
    expect(count).toBe(1);

    const reloaded = await Appointment.findById(appt._id);
    expect(reloaded.status).toBe(STATUS.EXPIRED);

    const after = await getAvailability({ providerId: provider._id, serviceId: service._id, date: DATE, now: NOW });
    expect(after.slots).toContain(appt.start.toISOString());
  });

  it('leaves un-lapsed holds alone and is idempotent', async () => {
    const service = await Service.create({ name: 'S', durationMinutes: 30, price: 100000 });
    const provider = await Provider.create({ name: 'P', services: [service._id] });
    // expiresAt in the future — not yet lapsed.
    await pending({ expiresAt: addMins(NOW, 10), provider, service });

    expect(await expirePending(NOW)).toBe(0);

    // A lapsed one: expiring twice is a no-op the second time.
    await pending({ expiresAt: new Date(NOW.getTime() - 1000), provider, service, time: '10:00' });
    expect(await expirePending(NOW)).toBe(1);
    expect(await expirePending(NOW)).toBe(0);
  });
});
