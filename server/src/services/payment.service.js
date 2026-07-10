import { getStripe } from '../utils/stripe.js';
import { env } from '../config/env.js';

// PKR displayed to users; Stripe test mode processes it as a normal 2-decimal
// currency (amounts already in paisa). Configurable if the account differs.
const CURRENCY = 'pkr';
const STRIPE_MIN_EXPIRY_SECONDS = 30 * 60; // Stripe's floor; OUR 15-min job is authoritative (BR-3).

// Create a hosted Checkout Session for a pending_payment appointment (Arch §6.2
// step 4, SEC §5). Amount comes from the server-side priceAtBooking snapshot —
// the client never sends an amount. metadata.appointmentId lets the webhook
// confirm the right booking.
export async function createCheckoutSession(appointment, { now = Date.now() } = {}) {
  await appointment.populate('service', 'name');
  const stripe = getStripe();

  return stripe.checkout.sessions.create({
    mode: 'payment',
    payment_method_types: ['card'],
    line_items: [
      {
        price_data: {
          currency: CURRENCY,
          product_data: { name: appointment.service?.name ?? 'Appointment' },
          unit_amount: appointment.priceAtBooking,
        },
        quantity: 1,
      },
    ],
    metadata: { appointmentId: String(appointment._id) },
    expires_at: Math.floor(now / 1000) + STRIPE_MIN_EXPIRY_SECONDS,
    success_url: `${env.CLIENT_URL}/booking/success?appointmentId=${appointment._id}`,
    cancel_url: `${env.CLIENT_URL}/booking/cancelled`,
  });
}
