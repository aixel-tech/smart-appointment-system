import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

import { env } from '../config/env.js';
import { connectDb } from '../config/db.js';
import { User } from '../models/User.js';
import { Service } from '../models/Service.js';
import { Provider } from '../models/Provider.js';
import { Appointment, STATUS } from '../models/Appointment.js';
import { businessTimeToUtc, formatInBusinessTz, addDaysStr, addMins } from '../utils/time.js';

const BCRYPT_COST = 12; // SEC §2.1 — same cost as live registration.

// Weekday windows Mon–Sat 09:00–17:00 (closed Sunday).
const WEEKLY_HOURS = [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, start: '09:00', end: '17:00' }));

const DEMO_SERVICES = [
  { name: 'Dental Checkup', durationMinutes: 30, price: 200000, description: 'Routine dental examination.' },
  { name: 'Teeth Cleaning', durationMinutes: 60, price: 350000, description: 'Professional scaling and polishing.' },
  { name: 'Root Canal', durationMinutes: 90, price: 800000, description: 'Endodontic treatment.' },
  { name: 'Braces Consultation', durationMinutes: 120, price: 500000, description: 'Orthodontic assessment.' },
];

const DEMO_PROVIDERS = [
  { name: 'Dr. Ayesha Khan', title: 'Dentist' },
  { name: 'Dr. Bilal Ahmed', title: 'Orthodontist' },
  { name: 'Dr. Sana Malik', title: 'Hygienist' },
];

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

// Upsert services by name (idempotent). Returns the docs.
async function seedServices() {
  const docs = [];
  for (const s of DEMO_SERVICES) {
    // eslint-disable-next-line no-await-in-loop
    const doc = await Service.findOneAndUpdate({ name: s.name }, s, { upsert: true, new: true, setDefaultsOnInsert: true });
    docs.push(doc);
  }
  return docs;
}

// Upsert providers by name, each offering all services, with Mon–Sat hours.
async function seedProviders(services) {
  const serviceIds = services.map((s) => s._id);
  const docs = [];
  for (const p of DEMO_PROVIDERS) {
    // eslint-disable-next-line no-await-in-loop
    const doc = await Provider.findOneAndUpdate(
      { name: p.name },
      { ...p, services: serviceIds, weeklyHours: WEEKLY_HOURS, isActive: true },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    docs.push(doc);
  }
  return docs;
}

// A handful of past/future appointments for the demo customer so the admin
// dashboard has data. Guarded by count so re-runs don't pile up.
async function seedAppointments({ customer, provider, service, now = new Date() }) {
  if ((await Appointment.countDocuments({ customer: customer._id })) > 0) return 0;

  const todayStr = formatInBusinessTz(now, 'yyyy-MM-dd');
  const at = (dayOffset, time) => businessTimeToUtc(addDaysStr(todayStr, dayOffset), time);

  const rows = [
    // Past, completed + paid (revenue).
    { start: at(-3, '10:00'), status: STATUS.COMPLETED, paidAt: at(-3, '09:00') },
    { start: at(-1, '11:00'), status: STATUS.COMPLETED, paidAt: at(-1, '10:00') },
    // Upcoming confirmed + paid.
    { start: at(1, '10:00'), status: STATUS.CONFIRMED, paidAt: now },
    { start: at(2, '14:00'), status: STATUS.CONFIRMED, paidAt: now },
  ];

  await Appointment.create(
    rows.map((r) => ({
      customer: customer._id,
      provider: provider._id,
      service: service._id,
      start: r.start,
      end: addMins(r.start, service.durationMinutes),
      priceAtBooking: service.price,
      status: r.status,
      paidAt: r.paidAt,
    }))
  );
  return rows.length;
}

// Seed the whole demo dataset. Assumes an open Mongoose connection so this can
// run under the CLI or against the in-memory test DB. Idempotent throughout.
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

  const services = await seedServices();
  const providers = await seedProviders(services);
  log(`  catalog  ${services.length} services, ${providers.length} providers`);

  const created = await seedAppointments({ customer: customer.user, provider: providers[0], service: services[0] });
  log(`  bookings ${created > 0 ? `created ${created} demo appointment(s)` : 'already present'}`);

  return { admin: admin.user, customer: customer.user, services, providers };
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
