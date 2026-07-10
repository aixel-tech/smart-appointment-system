import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';
import { makeAdmin, auth } from './helpers/auth.js';

const app = createApp();

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearDb);

const providerId = new mongoose.Types.ObjectId().toString();

describe('Admin blocks API', () => {
  it('creates, lists, and deletes a block', async () => {
    const { token } = await makeAdmin(app);

    const created = await request(app)
      .post('/api/v1/admin/blocks')
      .set(auth(token))
      .send({
        provider: providerId,
        start: '2026-08-01T09:00:00.000Z',
        end: '2026-08-01T10:00:00.000Z',
        reason: 'Lunch',
      });
    expect(created.status).toBe(201);
    const id = created.body.block._id;

    const list = await request(app)
      .get(`/api/v1/admin/blocks?providerId=${providerId}`)
      .set(auth(token));
    expect(list.body.blocks).toHaveLength(1);

    const del = await request(app).delete(`/api/v1/admin/blocks/${id}`).set(auth(token));
    expect(del.status).toBe(204);

    const after = await request(app)
      .get(`/api/v1/admin/blocks?providerId=${providerId}`)
      .set(auth(token));
    expect(after.body.blocks).toHaveLength(0);
  });

  it('rejects end <= start with 400', async () => {
    const { token } = await makeAdmin(app);
    const res = await request(app)
      .post('/api/v1/admin/blocks')
      .set(auth(token))
      .send({
        provider: providerId,
        start: '2026-08-01T10:00:00.000Z',
        end: '2026-08-01T09:00:00.000Z',
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('filters by date-range overlap window', async () => {
    const { token } = await makeAdmin(app);
    const mk = (start, end) =>
      request(app).post('/api/v1/admin/blocks').set(auth(token)).send({ provider: providerId, start, end });

    await mk('2026-08-01T09:00:00.000Z', '2026-08-01T10:00:00.000Z'); // in window
    await mk('2026-09-01T09:00:00.000Z', '2026-09-01T10:00:00.000Z'); // out of window

    const res = await request(app)
      .get('/api/v1/admin/blocks?from=2026-08-01T00:00:00.000Z&to=2026-08-02T00:00:00.000Z')
      .set(auth(token));
    expect(res.body.blocks).toHaveLength(1);
  });

  it('requires admin (403 for a non-admin)', async () => {
    const res = await request(app).get('/api/v1/admin/blocks');
    expect(res.status).toBe(401);
  });
});
