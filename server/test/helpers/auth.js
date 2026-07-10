import request from 'supertest';
import { User } from '../../src/models/User.js';

// Register a customer and return { token, user }. DB is cleared between tests so
// the default email is safe to reuse.
export async function makeCustomer(app, overrides = {}) {
  const creds = {
    name: 'Test Customer',
    email: 'customer@test.local',
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/v1/auth/register').send(creds);
  return { token: res.body.accessToken, user: res.body.user, creds };
}

// Register then promote to admin in the DB. requireAuth reads the role from the
// DB (not the token claim), so the original access token works as admin.
export async function makeAdmin(app, overrides = {}) {
  const { token, user, creds } = await makeCustomer(app, {
    email: 'admin@test.local',
    ...overrides,
  });
  await User.updateOne({ _id: user._id }, { role: 'admin' });
  return { token, user: { ...user, role: 'admin' }, creds };
}

export const auth = (token) => ({ Authorization: `Bearer ${token}` });
