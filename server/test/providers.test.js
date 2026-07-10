import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Service } from '../src/models/Service.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';
import { makeAdmin, auth } from './helpers/auth.js';

const app = createApp();

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearDb);

async function makeService(props = {}) {
  return Service.create({ name: 'Checkup', durationMinutes: 30, price: 200000, ...props });
}

describe('Admin providers CRUD', () => {
  it('creates a provider with weekly hours and services', async () => {
    const { token } = await makeAdmin(app);
    const svc = await makeService();

    const res = await request(app)
      .post('/api/v1/admin/providers')
      .set(auth(token))
      .send({
        name: 'Dr. Ahmed',
        title: 'Dentist',
        services: [String(svc._id)],
        weeklyHours: [{ weekday: 1, start: '09:00', end: '17:00' }],
      });

    expect(res.status).toBe(201);
    expect(res.body.provider.weeklyHours).toHaveLength(1);
  });

  it('rejects invalid weekly hours (start after end) with 400', async () => {
    const { token } = await makeAdmin(app);
    const res = await request(app)
      .post('/api/v1/admin/providers')
      .set(auth(token))
      .send({ name: 'Bad', weeklyHours: [{ weekday: 1, start: '17:00', end: '09:00' }] });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('Public GET /providers?serviceId=', () => {
  it('returns only active providers offering that service', async () => {
    const { token } = await makeAdmin(app);
    const svcA = await makeService({ name: 'A' });
    const svcB = await makeService({ name: 'B' });

    const offersA = await request(app)
      .post('/api/v1/admin/providers')
      .set(auth(token))
      .send({ name: 'Offers A', services: [String(svcA._id)] });
    await request(app)
      .post('/api/v1/admin/providers')
      .set(auth(token))
      .send({ name: 'Offers B only', services: [String(svcB._id)] });

    // Inactive provider that offers A — must be excluded.
    const inactive = await request(app)
      .post('/api/v1/admin/providers')
      .set(auth(token))
      .send({ name: 'Inactive A', services: [String(svcA._id)] });
    await request(app)
      .patch(`/api/v1/admin/providers/${inactive.body.provider._id}`)
      .set(auth(token))
      .send({ isActive: false });

    const res = await request(app).get(`/api/v1/providers?serviceId=${svcA._id}`);
    expect(res.status).toBe(200);
    const names = res.body.providers.map((p) => p.name);
    expect(names).toEqual(['Offers A']);
    expect(offersA.status).toBe(201);
  });

  it('requires a serviceId query param', async () => {
    const res = await request(app).get('/api/v1/providers');
    expect(res.status).toBe(400);
  });
});
