import { getStripe } from '../utils/stripe.js';
import { env } from '../config/env.js';
import { Appointment, STATUS, LIVE_STATUSES } from '../models/Appointment.js';
import { onBookingConfirmed } from './notification.hooks.js';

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

// Verify + parse a webhook payload against the raw body (SEC §5). Throws on a bad
// signature — the caller turns that into a 400.
export function constructWebhookEvent(rawBody, signature) {
  const stripe = getStripe();
  return stripe.webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET);
}

// Confirm a booking from checkout.session.completed (Arch §6.3). Idempotent:
// duplicate events are no-ops once confirmed. Handles the rare expired-then-paid
// edge — confirm if the slot is still free, else flag loudly for a manual refund.
export async function handleCheckoutCompleted(session) {
  const appointmentId = session?.metadata?.appointmentId;
  if (!appointmentId) {
    console.error('[webhook] checkout.session.completed with no appointmentId');
    return;
  }

  const appt = await Appointment.findById(appointmentId);
  if (!appt) {
    console.error(`[webhook] appointment ${appointmentId} not found`);
    return;
  }

  if (appt.status === STATUS.CONFIRMED) return; // already processed — idempotent

  if (appt.status === STATUS.PENDING) {
    appt.status = STATUS.CONFIRMED;
    appt.paidAt = new Date();
    appt.expiresAt = null;
    await appt.save();
    onBookingConfirmed(appt); // fire-and-forget confirmation email (T-050)
    return;
  }

  if (appt.status === STATUS.EXPIRED) {
    const conflict = await Appointment.findOne({
      provider: appt.provider,
      status: { $in: LIVE_STATUSES },
      start: { $lt: appt.end },
      end: { $gt: appt.start },
    });
    if (conflict) {
      console.error(
        `[webhook] PAID-BUT-SLOT-TAKEN appointment ${appt._id} — needs a manual refund (Stripe dashboard)`
      );
      return;
    }
    appt.status = STATUS.CONFIRMED;
    appt.paidAt = new Date();
    appt.expiresAt = null;
    await appt.save();
    onBookingConfirmed(appt);
    return;
  }

  // cancelled / completed / no_show: nothing to do; log for visibility.
  console.warn(`[webhook] ignoring paid event for ${appt._id} in status ${appt.status}`);
}
