// Booking-lifecycle notification hooks. Fire-and-forget — an email failure must
// never fail the triggering request (Arch §7). These are stubs until T-050 wires
// them to the Nodemailer transport; keeping them here decouples booking/payment
// logic from the mailer.
export function onBookingConfirmed(appointment) {
  console.log(`[notify] booking confirmed: ${appointment._id}`);
}

export function onBookingCancelled(appointment) {
  console.log(`[notify] booking cancelled: ${appointment._id}`);
}

export function onBookingRescheduled(appointment) {
  console.log(`[notify] booking rescheduled: ${appointment._id}`);
}
