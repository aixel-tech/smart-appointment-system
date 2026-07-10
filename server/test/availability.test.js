import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Service } from '../src/models/Service.js';
import { Provider } from '../src/models/Provider.js';
import { Block } from '../src/models/Block.js';
import { Appointment, STATUS } from '../src/models/Appointment.js';
import { getAvailability } from '../src/services/availability.service.js';
import { businessTimeToUtc, weekdayOf } from '../src/utils/time.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';

const app = createApp();

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearDb);

const DATE = '2026-07-13'; // within 60 days of NOW below
const NOW = new Date('2026-07-12T00:00:00Z'); // day before → all DATE slots are future
const WD = weekdayOf(DATE);

async function seed({ durationMinutes = 30 } = {}) {
  const service = await Service.create({ name: 'Svc', durationMinutes, price: 100000 });
  const provider = await Provider.create({
    name: 'Prov',
    services: [service._id],
    weeklyHours: [{ weekday: WD, start: '09:00', end: '17:00' }],
  });
  return { service, provider };
}

const slotsFor = (providerId, serviceId, date = DATE) =>
  getAvailability({ providerId, serviceId, date, now: NOW }).then((r) => r.slots);

describe('availability', () => {
  it('generates 30-min slots and fits the last one exactly at closing', async () => {
    const { service, provider } = await seed();
    const slots = await slotsFor(provider._id, service._id);
    expect(slots).toHaveLength(16); // 09:00 … 16:30
    expect(slots.at(-1)).toBe(businessTimeToUtc(DATE, '16:30').toISOString());
  });

  it('excludes a 90-min service that would run past closing', async () => {
    const { service, provider } = await seed({ durationMinutes: 90 });
    const slots = await slotsFor(provider._id, service._id);
    // Last valid start is 15:30 (ends 17:00); 16:00/16:30 excluded.
    expect(slots.at(-1)).toBe(businessTimeToUtc(DATE, '15:30').toISOString());
    expect(slots).not.toContain(businessTimeToUtc(DATE, '16:00').toISOString());
  });

  it('removes candidates overlapping a mid-day block (half-open)', async () => {
    const { service, provider } = await seed();
    await Block.create({
      provider: provider._id,
      start: businessTimeToUtc(DATE, '12:00'),
      end: businessTimeToUtc(DATE, '13:00'),
    });
    const slots = await slotsFor(provider._id, service._id);
    expect(slots).not.toContain(businessTimeToUtc(DATE, '12:00').toISOString());
    expect(slots).not.toContain(businessTimeToUtc(DATE, '12:30').toISOString());
    expect(slots).toContain(businessTimeToUtc(DATE, '11:30').toISOString()); // touches, no overlap
    expect(slots).toContain(businessTimeToUtc(DATE, '13:00').toISOString());
  });

  it('treats pending_payment bookings as occupying a slot', async () => {
    const { service, provider } = await seed();
    await Appointment.create({
      customer: new mongoose.Types.ObjectId(),
      provider: provider._id,
      service: service._id,
      start: businessTimeToUtc(DATE, '10:00'),
      end: businessTimeToUtc(DATE, '10:30'),
      priceAtBooking: 100000,
      status: STATUS.PENDING,
    });
    const slots = await slotsFor(provider._id, service._id);
    expect(slots).not.toContain(businessTimeToUtc(DATE, '10:00').toISOString());
  });

  it('does not let a cancelled booking block its slot', async () => {
    const { service, provider } = await seed();
    await Appointment.create({
      customer: new mongoose.Types.ObjectId(),
      provider: provider._id,
      service: service._id,
      start: businessTimeToUtc(DATE, '10:00'),
      end: businessTimeToUtc(DATE, '10:30'),
      priceAtBooking: 100000,
      status: STATUS.CANCELLED,
    });
    const slots = await slotsFor(provider._id, service._id);
    expect(slots).toContain(businessTimeToUtc(DATE, '10:00').toISOString());
  });

  it('returns no slots for a past day', async () => {
    const { service, provider } = await seed();
    const slots = await slotsFor(provider._id, service._id, '2026-07-01');
    expect(slots).toHaveLength(0);
  });

  it('serves availability over the public HTTP endpoint', async () => {
    const { service, provider } = await seed();
    const res = await request(app).get(
      `/api/v1/availability?providerId=${provider._id}&serviceId=${service._id}&date=${DATE}`
    );
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.slots)).toBe(true);
  });
});
