import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Service } from '../src/models/Service.js';
import { Provider } from '../src/models/Provider.js';
import { Appointment, STATUS } from '../src/models/Appointment.js';
import { getStats } from '../src/services/stats.service.js';
import { addMins } from '../src/utils/time.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';
import { makeAdmin, makeCustomer, auth } from './helpers/auth.js';

const app = createApp();

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearDb);

const NOW = new Date('2026-07-15T12:00:00Z');

async function refs() {
  const service = await Service.create({ name: 'Checkup', durationMinutes: 30, price: 200000 });
  const provider = await Provider.create({ name: 'Dr. Ahmed', services: [service._id] });
  return { service, provider };
}

async function mkAppt({ service, provider }, overrides = {}) {
  const start = new Date('2026-07-20T09:00:00Z');
  return Appointment.create({
    customer: new mongoose.Types.ObjectId(),
    provider: provider._id,
    service: service._id,
    start,
    end: addMins(start, 30),
    priceAtBooking: 200000,
    status: STATUS.CONFIRMED,
    ...overrides,
  });
}

describe('GET /admin/appointments', () => {
  it('is admin-only and supports status filtering + pagination shape', async () => {
    const { token } = await makeAdmin(app);
    const r = await refs();
    await mkAppt(r, { status: STATUS.CONFIRMED });
    await mkAppt(r, { status: STATUS.CANCELLED });

    const forbidden = await request(app).get('/api/v1/admin/appointments');
    expect(forbidden.status).toBe(401);

    const res = await request(app).get('/api/v1/admin/appointments?status=confirmed').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.appointments).toHaveLength(1);
    expect(res.body).toMatchObject({ total: 1, page: 1, pages: 1 });
    expect(res.body.appointments[0].provider.name).toBe('Dr. Ahmed'); // populated
  });
});

describe('POST /admin/appointments/:id/cancel', () => {
  it('cancels any confirmed booking with cancelledBy=admin (no 24h rule)', async () => {
    const { token } = await makeAdmin(app);
    const appt = await mkAppt(await refs());

    const res = await request(app)
      .post(`/api/v1/admin/appointments/${appt._id}/cancel`)
      .set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.appointment.status).toBe(STATUS.CANCELLED);
    expect(res.body.appointment.cancelledBy).toBe('admin');
  });
});

describe('POST /admin/appointments/:id/status', () => {
  it('marks a past confirmed booking completed', async () => {
    const { token } = await makeAdmin(app);
    const past = new Date(Date.now() - 60 * 60 * 1000);
    const appt = await mkAppt(await refs(), { start: past, end: addMins(past, 30) });

    const res = await request(app)
      .post(`/api/v1/admin/appointments/${appt._id}/status`)
      .set(auth(token))
      .send({ status: 'completed' });
    expect(res.status).toBe(200);
    expect(res.body.appointment.status).toBe(STATUS.COMPLETED);
  });

  it('rejects an invalid transition (future or non-confirmed) with 400', async () => {
    const { token } = await makeAdmin(app);
    const future = await mkAppt(await refs()); // 2026-07-20, future confirmed
    const res = await request(app)
      .post(`/api/v1/admin/appointments/${future._id}/status`)
      .set(auth(token))
      .send({ status: 'completed' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NOT_PAST');

    // completed -> cancelled is not a permitted transition via this route.
    const bad = await request(app)
      .post(`/api/v1/admin/appointments/${future._id}/status`)
      .set(auth(token))
      .send({ status: 'cancelled' });
    expect(bad.status).toBe(400);
  });

  it('customer token is forbidden', async () => {
    const { token } = await makeCustomer(app);
    const appt = await mkAppt(await refs());
    const res = await request(app)
      .post(`/api/v1/admin/appointments/${appt._id}/status`)
      .set(auth(token))
      .send({ status: 'completed' });
    expect(res.status).toBe(403);
  });
});

describe('getStats aggregation', () => {
  it('counts today/week and sums month revenue from paid bookings', async () => {
    const { service, provider } = await refs();
    const mk = (start, extra = {}) =>
      Appointment.create({
        customer: new mongoose.Types.ObjectId(),
        provider: provider._id,
        service: service._id,
        start,
        end: addMins(start, 30),
        priceAtBooking: 200000,
        status: STATUS.CONFIRMED,
        ...extra,
      });

    // Two today (one paid), one earlier this month (paid), one cancelled (ignored).
    await mk(new Date('2026-07-15T09:00:00Z'), { paidAt: new Date('2026-07-15T08:00:00Z') });
    await mk(new Date('2026-07-15T10:00:00Z'));
    await mk(new Date('2026-07-03T09:00:00Z'), { paidAt: new Date('2026-07-03T09:00:00Z') });
    await mk(new Date('2026-07-15T11:00:00Z'), { status: STATUS.CANCELLED });

    const stats = await getStats(NOW);
    expect(stats.todayCount).toBe(2); // two confirmed today (cancelled excluded)
    expect(stats.monthRevenue).toBe(400000); // two paid × 200000
    expect(stats.last30Days).toHaveLength(30);
    const total = stats.last30Days.reduce((s, d) => s + d.bookings, 0);
    expect(total).toBe(3); // three counted bookings in the last 30 days
  });
});
