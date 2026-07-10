import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

import { env } from '../config/env.js';
import { connectDb } from '../config/db.js';
import { User } from '../models/User.js';

const BCRYPT_COST = 12; // SEC §2.1 — same cost as live registration.

// The admin account is created ONLY here (PRD D-16) — there is no admin signup
// UI, which closes off privilege-escalation-by-registration.
const DEMO_CUSTOMER = {
  name: 'Demo Customer',
  email: 'customer@demo.test',
  password: 'demopass123',
  phone: '03001234567',
};

// Upsert a user by email without ever clobbering an existing password/hash, so
// re-running the seed is a no-op for already-seeded accounts (idempotent AC).
// Returns { user, created }.
async function upsertUser({ name, email, password, phone, role }) {
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    // Keep it usable on re-run: ensure the role is right and the account active,
    // but leave the stored password untouched.
    let changed = false;
    if (existing.role !== role) {
      existing.role = role;
      changed = true;
    }
    if (!existing.isActive) {
      existing.isActive = true;
      changed = true;
    }
    if (changed) await existing.save();
    return { user: existing, created: false };
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const user = await User.create({ name, email: normalizedEmail, passwordHash, phone, role });
  return { user, created: true };
}

// Seed the accounts that only need the User model. Assumes an open Mongoose
// connection so this can run under the CLI or against the in-memory test DB.
//
// NOTE: the catalog/appointment demo data (4 services, 3 providers with weekly
// hours, past/future appointments — T-013 AC) lands here once the Service /
// Provider / Block / Appointment models exist (T-020, T-032). It is intentionally
// deferred rather than stubbed, since it depends on those schemas.
export async function runSeed({ log = console.log } = {}) {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    throw new Error(
      'Seeding requires ADMIN_EMAIL and ADMIN_PASSWORD in server/.env (PRD D-16).'
    );
  }

  const admin = await upsertUser({
    name: 'Administrator',
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
    role: 'admin',
  });
  log(`  admin    ${admin.user.email} — ${admin.created ? 'created' : 'already present'}`);

  const customer = await upsertUser({ ...DEMO_CUSTOMER, role: 'customer' });
  log(`  customer ${customer.user.email} — ${customer.created ? 'created' : 'already present'}`);

  return { admin: admin.user, customer: customer.user };
}

// CLI entry: connect, seed, disconnect. Only runs when invoked directly
// (`npm run seed`), not when imported by a test.
async function main() {
  await connectDb();
  console.log('Seeding database…');
  await runSeed();
  console.log('Seed complete.');
  await mongoose.disconnect();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`\n✖ Seed failed: ${err.message}\n`);
    process.exit(1);
  });
}
