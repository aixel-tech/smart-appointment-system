import { asyncHandler } from '../utils/asyncHandler.js';
import { createBooking } from '../services/booking.service.js';
import { listMine, cancelOwn, rescheduleOwn } from '../services/appointment.service.js';

// Create a pending_payment booking. T-040 extends this to also open a Stripe
// Checkout session and return { checkoutUrl }.
export const createBookingCtrl = asyncHandler(async (req, res) => {
  const { providerId, serviceId, start } = req.body;
  const appointment = await createBooking({
    customerId: req.user._id,
    providerId,
    serviceId,
    start,
  });
  res.status(201).json({ appointment });
});

export const listMineCtrl = asyncHandler(async (req, res) => {
  const appointments = await listMine({ customerId: req.user._id, scope: req.query.scope });
  res.json({ appointments });
});

export const cancelCtrl = asyncHandler(async (req, res) => {
  const appointment = await cancelOwn({ customerId: req.user._id, appointmentId: req.params.id });
  res.json({ appointment });
});

export const rescheduleCtrl = asyncHandler(async (req, res) => {
  const appointment = await rescheduleOwn({
    customerId: req.user._id,
    appointmentId: req.params.id,
    newStart: req.body.start,
  });
  res.json({ appointment });
});
