import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach, vi } from 'vitest';

const sendMail = vi.fn();
vi.mock('../src/utils/mailer.js', () => ({ sendMail: (...a) => sendMail(...a) }));

import { User } from '../src/models/User.js';
import { Provider } from '../src/models/Provider.js';
import { Service } from '../src/models/Service.js';
import { Appointment, STATUS } from '../src/models/Appointment.js';
import { sendReminders } from '../src/jobs/reminders.js';
import { addMins } from '../src/utils/time.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearDb);
beforeEach(() => {
  sendMail.mockReset();
  sendMail.mockResolvedValue({ ok: true });
});

const NOW = new Date('2026-07-12T00:00:00Z');

async function seedRefs() {
  const customer = await User.create({ name: 'Sara', email: 'sara@example.com', passwordHash: 'x' });
  const service = await Service.create({ name: 'Checkup', durationMinutes: 30, price: 200000 });
  const provider = await Provider.create({ name: 'Dr. Ahmed', services: [service._id] });
  return { customer, service, provider };
}

async function appt({ customer, service, provider }, overrides) {
  const start = addMins(NOW, 24 * 60); // exactly 24h out → inside the window
  return Appointment.create({
    customer: customer._id,
    provider: provider._id,
    service: service._id,
    start,
    end: addMins(start, 30),
    priceAtBooking: 200000,
    status: STATUS.CONFIRMED,
    ...overrides,
  });
}

describe('sendReminders (BR-6)', () => {
  it('reminds a confirmed booking ~24h out and stamps reminderSentAt', async () => {
    const refs = await seedRefs();
    const a = await appt(refs);

    const count = await sendReminders(NOW);
    expect(count).toBe(1);
    // Email dispatch is fire-and-forget, so wait for the async send.
    await vi.waitFor(() => expect(sendMail).toHaveBeenCalledTimes(1));
    expect(sendMail.mock.calls[0][0].subject).toMatch(/reminder/i);

    const reloaded = await Appointment.findById(a._id);
    expect(reloaded.reminderSentAt).toBeTruthy();
  });

  it('is idempotent — a second run sends nothing', async () => {
    const refs = await seedRefs();
    await appt(refs);

    expect(await sendReminders(NOW)).toBe(1);
    await vi.waitFor(() => expect(sendMail).toHaveBeenCalledTimes(1));
    sendMail.mockClear();

    expect(await sendReminders(NOW)).toBe(0);
    await new Promise((r) => setTimeout(r, 20)); // let any stray async settle
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('never reminds a cancelled booking', async () => {
    const refs = await seedRefs();
    await appt(refs, { status: STATUS.CANCELLED });
    expect(await sendReminders(NOW)).toBe(0);
  });

  it('ignores bookings outside the reminder window', async () => {
    const refs = await seedRefs();
    await appt(refs, { start: addMins(NOW, 48 * 60), end: addMins(NOW, 48 * 60 + 30) });
    expect(await sendReminders(NOW)).toBe(0);
  });
});
