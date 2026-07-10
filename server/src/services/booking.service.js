import mongoose from 'mongoose';
import { Service } from '../models/Service.js';
import { Provider } from '../models/Provider.js';
import { Block } from '../models/Block.js';
import { Appointment, STATUS, LIVE_STATUSES } from '../models/Appointment.js';
import { ApiError } from '../utils/ApiError.js';
import {
  businessTimeToUtc,
  weekdayOf,
  isSlotAligned,
  addMins,
  formatInBusinessTz,
} from '../utils/time.js';
import { MAX_HORIZON_DAYS } from './availability.service.js';

export const HOLD_MINUTES = 15; // BR-3 payment hold.

const slotTaken = () =>
  ApiError.conflict('This slot was just booked. Please pick another.', 'SLOT_TAKEN');

// Validate a (provider, service, start) against the business rules, independent
// of the DB race check. Returns { service, provider, endDate }. Reused by
// booking and reschedule (T-033).
export async function validateSlot({ providerId, serviceId, start, now = new Date() }) {
  const startDate = start instanceof Date ? start : new Date(start);
  if (Number.isNaN(startDate.getTime())) {
    throw ApiError.badRequest('Invalid start time', 'INVALID_START');
  }

  const service = await Service.findById(serviceId);
  if (!service || !service.isActive) {
    throw ApiError.notFound('Service not available', 'SERVICE_NOT_FOUND');
  }
  const provider = await Provider.findById(providerId);
  if (!provider || !provider.isActive) {
    throw ApiError.notFound('Provider not available', 'PROVIDER_NOT_FOUND');
  }
  if (!provider.services.some((id) => String(id) === String(serviceId))) {
    throw ApiError.badRequest('This provider does not offer that service', 'PROVIDER_SERVICE_MISMATCH');
  }

  const endDate = addMins(startDate, service.durationMinutes);

  if (!isSlotAligned(startDate)) {
    throw ApiError.badRequest('Start time must align to a 30-minute slot', 'UNALIGNED_SLOT');
  }
  if (startDate <= now) {
    throw ApiError.badRequest('Cannot book a time in the past', 'PAST_SLOT');
  }
  if (startDate > addMins(now, MAX_HORIZON_DAYS * 24 * 60)) {
    throw ApiError.badRequest('Cannot book more than 60 days in advance', 'BEYOND_HORIZON');
  }

  // Must fall entirely within one of the provider's working windows for that
  // business-local weekday.
  const dateStr = formatInBusinessTz(startDate, 'yyyy-MM-dd');
  const windows = provider.weeklyHours.filter((h) => h.weekday === weekdayOf(dateStr));
  const insideHours = windows.some((w) => {
    const winStart = businessTimeToUtc(dateStr, w.start);
    const winEnd = businessTimeToUtc(dateStr, w.end);
    return startDate >= winStart && endDate <= winEnd;
  });
  if (!insideHours) {
    throw ApiError.badRequest('Selected time is outside working hours', 'OUTSIDE_HOURS');
  }

  return { service, provider, startDate, endDate };
}

// Inside a transaction: re-check for an overlapping live booking or block, then
// insert the pending_payment appointment. The partial unique index is the
// race backstop — a same-start collision throws E11000, mapped to 409 SLOT_TAKEN
// (Arch §6.2). Callers may pass an existing session (reschedule reuses one).
async function assertNoConflict({ providerId, startDate, endDate, session, excludeId }) {
  const apptFilter = {
    provider: providerId,
    status: { $in: LIVE_STATUSES },
    start: { $lt: endDate },
    end: { $gt: startDate },
  };
  if (excludeId) apptFilter._id = { $ne: excludeId };

  const [conflictAppt, conflictBlock] = await Promise.all([
    Appointment.findOne(apptFilter).session(session),
    Block.findOne({
      provider: providerId,
      start: { $lt: endDate },
      end: { $gt: startDate },
    }).session(session),
  ]);
  if (conflictAppt || conflictBlock) throw slotTaken();
}

export { assertNoConflict };

// Create a pending_payment booking atomically (Arch §6.2). Stripe Checkout is
// layered on in T-040; for now the caller gets the created appointment.
export async function createBooking({ customerId, providerId, serviceId, start, now = new Date() }) {
  const { service, startDate, endDate } = await validateSlot({ providerId, serviceId, start, now });

  const session = await mongoose.startSession();
  try {
    let created;
    await session.withTransaction(async () => {
      await assertNoConflict({ providerId, startDate, endDate, session });
      const docs = await Appointment.create(
        [
          {
            customer: customerId,
            provider: providerId,
            service: serviceId,
            start: startDate,
            end: endDate,
            priceAtBooking: service.price,
            status: STATUS.PENDING,
            expiresAt: addMins(now, HOLD_MINUTES),
          },
        ],
        { session }
      );
      created = docs[0];
    });
    return created;
  } catch (err) {
    if (err?.code === 11000) throw slotTaken(); // unique-index race backstop
    throw err;
  } finally {
    await session.endSession();
  }
}
