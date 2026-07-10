import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';

const app = createApp();

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearDb);

const validUser = {
  name: 'Sara Khan',
  email: 'sara@example.com',
  password: 'hunter2pass',
  phone: '03001234567',
};

async function registerUser() {
  const res = await request(app).post('/api/v1/auth/register').send(validUser);
  return res.body.accessToken;
}

describe('GET /api/v1/me', () => {
  it('requires authentication', async () => {
    const res = await request(app).get('/api/v1/me');
    expect(res.status).toBe(401);
  });

  it('returns the current user without secret fields', async () => {
    const token = await registerUser();
    const res = await request(app).get('/api/v1/me').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(validUser.email);
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.refreshTokenHash).toBeUndefined();
  });
});

describe('PATCH /api/v1/me', () => {
  it('updates name and phone', async () => {
    const token = await registerUser();
    const res = await request(app)
      .patch('/api/v1/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Sara A. Khan', phone: '03009999999' });

    expect(res.status).toBe(200);
    expect(res.body.user.name).toBe('Sara A. Khan');
    expect(res.body.user.phone).toBe('03009999999');

    const inDb = await User.findOne({ email: validUser.email });
    expect(inDb.name).toBe('Sara A. Khan');
  });

  it('rejects an attempt to change role (strict schema → 400)', async () => {
    const token = await registerUser();
    const res = await request(app)
      .patch('/api/v1/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ role: 'admin' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');

    const inDb = await User.findOne({ email: validUser.email });
    expect(inDb.role).toBe('customer');
  });

  it('rejects an attempt to change email (strict schema → 400)', async () => {
    const token = await registerUser();
    const res = await request(app)
      .patch('/api/v1/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'attacker@example.com' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');

    const inDb = await User.findOne({ email: validUser.email });
    expect(inDb).toBeTruthy(); // original email untouched
  });
});
