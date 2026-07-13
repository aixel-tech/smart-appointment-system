import mongoose from 'mongoose';
import { Appointment, STATUS } from '../models/Appointment.js';
import { ApiError } from '../utils/ApiError.js';
import { validateSlot, assertNoConflict } from './booking.service.js';
import { onBookingCancelled, onBookingRescheduled } from './notification.hooks.js';

const ADMIN_PAGE_SIZE = 20;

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
    .populate('provider', 'name title photoUrl')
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

// --- Admin operations (T-061) --------------------------------------------

// Filterable, paginated bookings list for the admin dashboard.
export async function adminListAppointments({ from, to, providerId, status, page = 1 } = {}) {
  const filter = {};
  if (providerId) filter.provider = providerId;
  if (status) filter.status = status;
  if (from || to) {
    filter.start = {};
    if (from) filter.start.$gte = from;
    if (to) filter.start.$lte = to;
  }

  const skip = (page - 1) * ADMIN_PAGE_SIZE;
  const [appointments, total] = await Promise.all([
    Appointment.find(filter)
      .sort({ start: 1 })
      .skip(skip)
      .limit(ADMIN_PAGE_SIZE)
      .populate('customer', 'name email')
      .populate('provider', 'name')
      .populate('service', 'name durationMinutes price'),
    Appointment.countDocuments(filter),
  ]);

  return { appointments, total, page, pages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)) };
}

// Admin cancel — no 24h rule (SEC §3.4). Emails the customer.
export async function adminCancel(appointmentId) {
  const appt = await Appointment.findById(appointmentId);
  if (!appt) throw ApiError.notFound('Appointment not found', 'APPOINTMENT_NOT_FOUND');
  if (![STATUS.CONFIRMED, STATUS.PENDING].includes(appt.status)) {
    throw ApiError.badRequest('Only active bookings can be cancelled', 'INVALID_STATUS');
  }
  appt.status = STATUS.CANCELLED;
  appt.cancelledBy = 'admin';
  await appt.save();
  onBookingCancelled(appt);
  return appt;
}

// Mark completed / no_show — past, confirmed bookings only (BR-7 whitelist).
export async function adminSetStatus({ appointmentId, status, now = new Date() }) {
  if (![STATUS.COMPLETED, STATUS.NO_SHOW].includes(status)) {
    throw ApiError.badRequest('Status must be completed or no_show', 'INVALID_TRANSITION');
  }
  const appt = await Appointment.findById(appointmentId);
  if (!appt) throw ApiError.notFound('Appointment not found', 'APPOINTMENT_NOT_FOUND');
  if (appt.status !== STATUS.CONFIRMED) {
    throw ApiError.badRequest('Only confirmed bookings can be marked', 'INVALID_TRANSITION');
  }
  if (appt.start >= now) {
    throw ApiError.badRequest('Only past appointments can be marked', 'NOT_PAST');
  }
  appt.status = status;
  await appt.save();
  return appt;
}
