import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { User } from '../src/models/User.js';
import { Service } from '../src/models/Service.js';
import { Provider } from '../src/models/Provider.js';
import { Appointment } from '../src/models/Appointment.js';
import { runSeed } from '../src/seeds/seed.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';

const app = createApp();

const ADMIN_EMAIL = 'admin@demo.test';
const ADMIN_PASSWORD = 'adminpass123';

beforeAll(async () => {
  await startTestDb();
  // The seed reads admin creds from env (PRD D-16); env is loaded once at import,
  // so set them here for the run.
  env.ADMIN_EMAIL = ADMIN_EMAIL;
  env.ADMIN_PASSWORD = ADMIN_PASSWORD;
});
afterAll(stopTestDb);
afterEach(clearDb);

const silent = { log: () => {} };

describe('seed script', () => {
  it('creates an admin that can log in', async () => {
    await runSeed(silent);

    const admin = await User.findOne({ email: ADMIN_EMAIL });
    expect(admin).toBeTruthy();
    expect(admin.role).toBe('admin');

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('admin');
  });

  it('creates the demo customer', async () => {
    await runSeed(silent);
    const customer = await User.findOne({ email: 'customer@demo.test' });
    expect(customer).toBeTruthy();
    expect(customer.role).toBe('customer');
  });

  it('seeds catalog + demo appointments for the dashboard', async () => {
    await runSeed(silent);
    expect(await Service.countDocuments()).toBe(4);
    expect(await Provider.countDocuments()).toBe(3);
    expect(await Appointment.countDocuments()).toBeGreaterThan(0);
    // Providers offer the services and have weekly hours.
    const provider = await Provider.findOne({ name: 'Dr. Ayesha Khan' });
    expect(provider.services).toHaveLength(4);
    expect(provider.weeklyHours.length).toBeGreaterThan(0);
  });

  it('is idempotent — re-running does not duplicate data', async () => {
    await runSeed(silent);
    await runSeed(silent);

    expect(await User.countDocuments({ email: ADMIN_EMAIL })).toBe(1);
    expect(await User.countDocuments({ email: 'customer@demo.test' })).toBe(1);
    expect(await Service.countDocuments()).toBe(4);
    expect(await Provider.countDocuments()).toBe(3);
    const appts = await Appointment.countDocuments();
    await runSeed(silent);
    expect(await Appointment.countDocuments()).toBe(appts); // no pile-up
  });

  it('fails clearly when admin credentials are absent', async () => {
    const saved = env.ADMIN_PASSWORD;
    env.ADMIN_PASSWORD = undefined;
    await expect(runSeed(silent)).rejects.toThrow(/ADMIN_EMAIL and ADMIN_PASSWORD/);
    env.ADMIN_PASSWORD = saved;
  });
});
