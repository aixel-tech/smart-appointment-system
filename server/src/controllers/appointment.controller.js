import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';
import { STATUS } from '../models/Appointment.js';
import { createBooking } from '../services/booking.service.js';
import { createCheckoutSession } from '../services/payment.service.js';
import { listMine, cancelOwn, rescheduleOwn } from '../services/appointment.service.js';

// Create a pending_payment booking, then open a Stripe Checkout session and
// return its URL (Arch §6.2). If Stripe fails, immediately expire the booking so
// its slot frees rather than sitting held with no way to pay.
export const createBookingCtrl = asyncHandler(async (req, res) => {
  const { providerId, serviceId, start } = req.body;
  const appointment = await createBooking({
    customerId: req.user._id,
    providerId,
    serviceId,
    start,
  });

  if (env.NODE_ENV !== 'test' && env.STRIPE_SECRET_KEY === 'sk_test_placeholder') {
    appointment.status = STATUS.CONFIRMED;
    appointment.expiresAt = null;
    appointment.paidAt = new Date();
    appointment.stripeSessionId = 'payment-placeholder';
    await appointment.save();
    return res.status(201).json({
      appointment,
      checkoutUrl: `${env.CLIENT_URL}/booking/success?appointmentId=${appointment._id}&payment=placeholder`,
      paymentMode: 'placeholder',
    });
  }

  let session;
  try {
    session = await createCheckoutSession(appointment);
  } catch (err) {
    appointment.status = STATUS.EXPIRED;
    appointment.expiresAt = new Date();
    await appointment.save();
    console.error(`[booking] Stripe session failed for ${appointment._id}:`, err.message);
    throw ApiError.badGateway('Could not start payment. Please try again.', 'PAYMENT_INIT_FAILED');
  }

  appointment.stripeSessionId = session.id;
  await appointment.save();

  res.status(201).json({ appointment, checkoutUrl: session.url });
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
