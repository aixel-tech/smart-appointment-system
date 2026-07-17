import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Service } from '../src/models/Service.js';
import { Provider } from '../src/models/Provider.js';
import { Appointment, STATUS } from '../src/models/Appointment.js';
import { cancelOwn, rescheduleOwn, listMine } from '../src/services/appointment.service.js';
import { getAvailability } from '../src/services/availability.service.js';
import { businessTimeToUtc, weekdayOf, addMins, addDaysStr } from '../src/utils/time.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';
import { makeCustomer, auth } from './helpers/auth.js';

const app = createApp();

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearDb);

const DATE = addDaysStr(new Date().toISOString().slice(0, 10), 7);
const NOW = new Date(businessTimeToUtc(DATE, '09:00').getTime() - 33 * 60 * 60 * 1000);
const WD = weekdayOf(DATE);

async function seedProvider() {
  const service = await Service.create({ name: 'Svc', durationMinutes: 30, price: 200000 });
  const provider = await Provider.create({
    name: 'Prov',
    services: [service._id],
    weeklyHours: [{ weekday: WD, start: '09:00', end: '17:00' }],
  });
  return { service, provider };
}

async function confirmedAppt({ service, provider, customer, time = '09:00', status = STATUS.CONFIRMED }) {
  const start = businessTimeToUtc(DATE, time);
  return Appointment.create({
    customer,
    provider: provider._id,
    service: service._id,
    start,
    end: addMins(start, 30),
    priceAtBooking: 200000,
    status,
    paidAt: NOW,
  });
}

describe('cancel (BR-4 24h guard)', () => {
  it('cancels a confirmed booking >24h away', async () => {
    const { service, provider } = await seedProvider();
    const customer = new mongoose.Types.ObjectId();
    const appt = await confirmedAppt({ service, provider, customer }); // DATE 09:00, ~33h out
    const res = await cancelOwn({ customerId: customer, appointmentId: appt._id, now: NOW });
    expect(res.status).toBe(STATUS.CANCELLED);
    expect(res.cancelledBy).toBe('customer');
  });

  it('rejects a cancel inside 24h with 403 CANCEL_WINDOW_PASSED', async () => {
    const { service, provider } = await seedProvider();
    const customer = new mongoose.Types.ObjectId();
    const appt = await confirmedAppt({ service, provider, customer });
    // now is 23h before start → inside the window.
    const near = new Date(appt.start.getTime() - 23 * 60 * 60 * 1000);
    await expect(
      cancelOwn({ customerId: customer, appointmentId: appt._id, now: near })
    ).rejects.toMatchObject({ code: 'CANCEL_WINDOW_PASSED', statusCode: 403 });
  });

  it("returns 404 for another user's appointment id", async () => {
    const { service, provider } = await seedProvider();
    const owner = new mongoose.Types.ObjectId();
    const appt = await confirmedAppt({ service, provider, customer: owner });
    await expect(
      cancelOwn({ customerId: new mongoose.Types.ObjectId(), appointmentId: appt._id, now: NOW })
    ).rejects.toMatchObject({ code: 'APPOINTMENT_NOT_FOUND', statusCode: 404 });
  });

  it('frees the slot in availability immediately after cancel', async () => {
    const { service, provider } = await seedProvider();
    const customer = new mongoose.Types.ObjectId();
    const appt = await confirmedAppt({ service, provider, customer });

    const before = await getAvailability({
      providerId: provider._id,
      serviceId: service._id,
      date: DATE,
      now: NOW,
    });
    expect(before.slots).not.toContain(appt.start.toISOString());

    await cancelOwn({ customerId: customer, appointmentId: appt._id, now: NOW });

    const after = await getAvailability({
      providerId: provider._id,
      serviceId: service._id,
      date: DATE,
      now: NOW,
    });
    expect(after.slots).toContain(appt.start.toISOString());
  });
});

describe('reschedule', () => {
  it('rejects rescheduling onto a taken slot with 409', async () => {
    const { service, provider } = await seedProvider();
    const customer = new mongoose.Types.ObjectId();
    const appt = await confirmedAppt({ service, provider, customer, time: '09:00' });
    // Another live booking occupies 10:00.
    await confirmedAppt({ service, provider, customer: new mongoose.Types.ObjectId(), time: '10:00' });

    await expect(
      rescheduleOwn({
        customerId: customer,
        appointmentId: appt._id,
        newStart: businessTimeToUtc(DATE, '10:00').toISOString(),
        now: NOW,
      })
    ).rejects.toMatchObject({ code: 'SLOT_TAKEN', statusCode: 409 });
  });

  it('moves the booking to a free slot, keeping the price snapshot', async () => {
    const { service, provider } = await seedProvider();
    const customer = new mongoose.Types.ObjectId();
    const appt = await confirmedAppt({ service, provider, customer, time: '09:00' });

    const moved = await rescheduleOwn({
      customerId: customer,
      appointmentId: appt._id,
      newStart: businessTimeToUtc(DATE, '11:00').toISOString(),
      now: NOW,
    });
    expect(moved.start.toISOString()).toBe(businessTimeToUtc(DATE, '11:00').toISOString());
    expect(moved.priceAtBooking).toBe(200000);
    expect(moved.status).toBe(STATUS.CONFIRMED);
  });
});

describe('GET /appointments/mine (HTTP)', () => {
  it('returns only the caller’s upcoming bookings', async () => {
    const { service, provider } = await seedProvider();
    const { token, user } = await makeCustomer(app);

    await confirmedAppt({ service, provider, customer: user._id, time: '09:00' }); // future
    // A past booking for the same customer.
    const pastStart = new Date('2020-01-01T09:00:00Z');
    await Appointment.create({
      customer: user._id,
      provider: provider._id,
      service: service._id,
      start: pastStart,
      end: addMins(pastStart, 30),
      priceAtBooking: 200000,
      status: STATUS.COMPLETED,
    });

    const res = await request(app).get('/api/v1/appointments/mine?scope=upcoming').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.appointments).toHaveLength(1);
    expect(res.body.appointments[0].provider.name).toBe('Prov'); // populated
  });
});
