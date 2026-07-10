import mongoose from 'mongoose';
import { Appointment, STATUS } from '../models/Appointment.js';
import { ApiError } from '../utils/ApiError.js';
import { validateSlot, assertNoConflict } from './booking.service.js';
import { onBookingCancelled, onBookingRescheduled } from './notification.hooks.js';

const CANCEL_WINDOW_MS = 24 * 60 * 60 * 1000; // BR-4

// Ownership-scoped fetch (SEC §3.3): query by id AND customer, 404 on miss so we
// never confirm another user's appointment exists.
async function findOwned(customerId, appointmentId) {
  const appt = await Appointment.findOne({ _id: appointmentId, customer: customerId });
  if (!appt) throw ApiError.notFound('Appointment not found', 'APPOINTMENT_NOT_FOUND');
  return appt;
}

// upcoming = start in the future; past = already started. Populated for display.
export async function listMine({ customerId, scope = 'upcoming', now = new Date() }) {
  const filter = { customer: customerId };
  filter.start = scope === 'past' ? { $lt: now } : { $gte: now };
  return Appointment.find(filter)
    .sort({ start: scope === 'past' ? -1 : 1 })
    .populate('provider', 'name title')
    .populate('service', 'name durationMinutes price');
}

// Customers may cancel a confirmed booking only >24h out (BR-4). Slot frees
// automatically via the partial index once status leaves the live set.
export async function cancelOwn({ customerId, appointmentId, now = new Date() }) {
  const appt = await findOwned(customerId, appointmentId);
  if (appt.status !== STATUS.CONFIRMED) {
    throw ApiError.badRequest('Only confirmed bookings can be cancelled', 'INVALID_STATUS');
  }
  if (appt.start.getTime() - now.getTime() <= CANCEL_WINDOW_MS) {
    throw ApiError.forbidden('Cancellations close 24 hours before the appointment', 'CANCEL_WINDOW_PASSED');
  }
  appt.status = STATUS.CANCELLED;
  appt.cancelledBy = 'customer';
  await appt.save();
  onBookingCancelled(appt); // fire-and-forget
  return appt;
}

// Reschedule same service/provider to a new slot, >24h before the CURRENT start
// (BR-4). Conflict-checked in a transaction; payment carries over (same price
// snapshot, status stays confirmed).
export async function rescheduleOwn({ customerId, appointmentId, newStart, now = new Date() }) {
  const appt = await findOwned(customerId, appointmentId);
  if (appt.status !== STATUS.CONFIRMED) {
    throw ApiError.badRequest('Only confirmed bookings can be rescheduled', 'INVALID_STATUS');
  }
  if (appt.start.getTime() - now.getTime() <= CANCEL_WINDOW_MS) {
    throw ApiError.forbidden('Changes close 24 hours before the appointment', 'CANCEL_WINDOW_PASSED');
  }

  const { startDate, endDate } = await validateSlot({
    providerId: appt.provider,
    serviceId: appt.service,
    start: newStart,
    now,
  });

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await assertNoConflict({
        providerId: appt.provider,
        startDate,
        endDate,
        session,
        excludeId: appt._id,
      });
      appt.start = startDate;
      appt.end = endDate;
      await appt.save({ session });
    });
    // Detach the transaction session before the fire-and-forget hook populates
    // the doc — the session is ended in `finally` and would otherwise expire mid-populate.
    appt.$session(null);
    onBookingRescheduled(appt);
    return appt;
  } catch (err) {
    if (err?.code === 11000) {
      throw ApiError.conflict('This slot was just booked. Please pick another.', 'SLOT_TAKEN');
    }
    throw err;
  } finally {
    await session.endSession();
  }
}
