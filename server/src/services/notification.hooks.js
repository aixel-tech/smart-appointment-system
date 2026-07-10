import { sendMail } from '../utils/mailer.js';
import {
  confirmationEmail,
  cancellationEmail,
  rescheduleEmail,
  reminderEmail,
} from '../emails/templates.js';

// Booking-lifecycle notifications (Arch §7). Fire-and-forget: every send is
// wrapped so a mail failure NEVER propagates to the triggering request. Each
// function catches internally, so the returned promise always resolves — callers
// may ignore it (no unhandled rejection) or await it (tests).

// Load the fields the templates need from an appointment doc (populating refs).
async function loadEmailData(appointment) {
  await appointment.populate([
    { path: 'customer', select: 'name email' },
    { path: 'provider', select: 'name' },
    { path: 'service', select: 'name' },
  ]);
  return {
    customerEmail: appointment.customer?.email,
    customerName: appointment.customer?.name ?? 'there',
    providerName: appointment.provider?.name ?? '',
    serviceName: appointment.service?.name ?? '',
    start: appointment.start,
    price: appointment.priceAtBooking,
  };
}

async function safeSend(appointment, buildTemplate, label) {
  try {
    const data = await loadEmailData(appointment);
    if (!data.customerEmail) return;
    await sendMail(buildTemplate(data));
  } catch (err) {
    console.error(`[notify] ${label} email failed for ${appointment._id}:`, err.message);
  }
}

export const onBookingConfirmed = (appt) => safeSend(appt, confirmationEmail, 'confirmation');
export const onBookingCancelled = (appt) => safeSend(appt, cancellationEmail, 'cancellation');
export const onBookingRescheduled = (appt) => safeSend(appt, rescheduleEmail, 'reschedule');
export const onBookingReminder = (appt) => safeSend(appt, reminderEmail, 'reminder');
