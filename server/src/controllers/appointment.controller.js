import { asyncHandler } from '../utils/asyncHandler.js';
import { createBooking } from '../services/booking.service.js';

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
