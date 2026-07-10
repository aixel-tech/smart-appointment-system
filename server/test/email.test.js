import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach, vi } from 'vitest';
import mongoose from 'mongoose';

// Capture outgoing mail (resolving spy — never rejecting, to avoid vitest's
// unhandled-rejection flagging of throwing mocks).
const sendMail = vi.fn();
vi.mock('../src/utils/mailer.js', () => ({ sendMail: (...a) => sendMail(...a) }));

import { User } from '../src/models/User.js';
import { Provider } from '../src/models/Provider.js';
import { Service } from '../src/models/Service.js';
import { Appointment, STATUS } from '../src/models/Appointment.js';
import {
  confirmationEmail,
  cancellationEmail,
  reminderEmail,
} from '../src/emails/templates.js';
import {
  onBookingConfirmed,
  onBookingCancelled,
} from '../src/services/notification.hooks.js';
import { addMins } from '../src/utils/time.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearDb);
beforeEach(() => {
  sendMail.mockReset();
  sendMail.mockResolvedValue({ ok: true });
});

const data = {
  customerEmail: 'sara@example.com',
  customerName: 'Sara',
  providerName: 'Dr. Ahmed',
  serviceName: 'Dental Checkup',
  start: new Date('2026-08-01T04:00:00Z'),
  price: 200000,
};

describe('email templates (pure)', () => {
  it('builds a confirmation with recipient, subject, and details', () => {
    const mail = confirmationEmail(data);
    expect(mail.to).toBe('sara@example.com');
    expect(mail.subject).toMatch(/confirmed/i);
    expect(mail.html).toContain('Dental Checkup');
    expect(mail.html).toContain('Dr. Ahmed');
    expect(mail.html).toContain('Rs 2,000');
  });

  it('builds cancellation and reminder subjects', () => {
    expect(cancellationEmail(data).subject).toMatch(/cancelled/i);
    expect(reminderEmail(data).subject).toMatch(/reminder/i);
  });
});

describe('notification hooks dispatch mail', () => {
  async function seedAppointment() {
    const customer = await User.create({
      name: 'Sara',
      email: 'sara@example.com',
      passwordHash: 'x',
    });
    const service = await Service.create({ name: 'Checkup', durationMinutes: 30, price: 200000 });
    const provider = await Provider.create({ name: 'Dr. Ahmed', services: [service._id] });
    const start = new Date('2026-08-01T04:00:00Z');
    return Appointment.create({
      customer: customer._id,
      provider: provider._id,
      service: service._id,
      start,
      end: addMins(start, 30),
      priceAtBooking: 200000,
      status: STATUS.CONFIRMED,
    });
  }

  it('sends a confirmation email to the customer', async () => {
    const appt = await seedAppointment();
    await onBookingConfirmed(appt);
    expect(sendMail).toHaveBeenCalledTimes(1);
    expect(sendMail.mock.calls[0][0]).toMatchObject({
      to: 'sara@example.com',
      subject: expect.stringMatching(/confirmed/i),
    });
  });

  it('sends a cancellation email', async () => {
    const appt = await seedAppointment();
    await onBookingCancelled(appt);
    expect(sendMail.mock.calls[0][0].subject).toMatch(/cancelled/i);
  });

  it('sends nothing when the customer has no email (missing user)', async () => {
    const service = await Service.create({ name: 'Checkup', durationMinutes: 30, price: 200000 });
    const provider = await Provider.create({ name: 'Dr. Ahmed', services: [service._id] });
    const start = new Date('2026-08-01T04:00:00Z');
    const appt = await Appointment.create({
      customer: new mongoose.Types.ObjectId(), // no such user
      provider: provider._id,
      service: service._id,
      start,
      end: addMins(start, 30),
      priceAtBooking: 200000,
      status: STATUS.CONFIRMED,
    });
    await onBookingConfirmed(appt);
    expect(sendMail).not.toHaveBeenCalled();
  });
});
