import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';
import { makeCustomer, makeAdmin, auth } from './helpers/auth.js';

const app = createApp();

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearDb);

const validService = { name: 'Dental Checkup', durationMinutes: 30, price: 200000 };

describe('Admin services CRUD', () => {
  it('rejects a non-admin (403) and an anonymous request (401)', async () => {
    const { token } = await makeCustomer(app);
    expect((await request(app).get('/api/v1/admin/services')).status).toBe(401);
    expect(
      (await request(app).get('/api/v1/admin/services').set(auth(token))).status
    ).toBe(403);
  });

  it('creates, lists, and edits a service', async () => {
    const { token } = await makeAdmin(app);

    const created = await request(app)
      .post('/api/v1/admin/services')
      .set(auth(token))
      .send(validService);
    expect(created.status).toBe(201);
    expect(created.body.service.name).toBe('Dental Checkup');
    const id = created.body.service._id;

    const patched = await request(app)
      .patch(`/api/v1/admin/services/${id}`)
      .set(auth(token))
      .send({ price: 250000 });
    expect(patched.status).toBe(200);
    expect(patched.body.service.price).toBe(250000);

    const list = await request(app).get('/api/v1/admin/services').set(auth(token));
    expect(list.body.services).toHaveLength(1);
  });

  it('rejects an invalid duration at the API (BR-1)', async () => {
    const { token } = await makeAdmin(app);
    const res = await request(app)
      .post('/api/v1/admin/services')
      .set(auth(token))
      .send({ ...validService, durationMinutes: 45 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('Public GET /services', () => {
  it('returns active services but hides deactivated ones (BR-8)', async () => {
    const { token } = await makeAdmin(app);

    const active = await request(app)
      .post('/api/v1/admin/services')
      .set(auth(token))
      .send(validService);
    const inactive = await request(app)
      .post('/api/v1/admin/services')
      .set(auth(token))
      .send({ ...validService, name: 'Retired Service' });

    // Deactivate the second one.
    await request(app)
      .patch(`/api/v1/admin/services/${inactive.body.service._id}`)
      .set(auth(token))
      .send({ isActive: false });

    const publicList = await request(app).get('/api/v1/services');
    expect(publicList.status).toBe(200);
    const names = publicList.body.services.map((s) => s.name);
    expect(names).toContain('Dental Checkup');
    expect(names).not.toContain('Retired Service');

    // Admin still sees both.
    const adminList = await request(app).get('/api/v1/admin/services').set(auth(token));
    expect(adminList.body.services).toHaveLength(2);
    expect(active.status).toBe(201);
  });
});
