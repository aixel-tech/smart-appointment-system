import mongoose from 'mongoose';

// Booking statuses and the only legal transitions (BR-7).
export const STATUS = {
  PENDING: 'pending_payment',
  CONFIRMED: 'confirmed',
  CANCELLED: 'cancelled',
  COMPLETED: 'completed',
  NO_SHOW: 'no_show',
  EXPIRED: 'expired',
};

// "Live" bookings occupy a slot — everything else frees it (Arch §4.5 / §6.1).
export const LIVE_STATUSES = [STATUS.PENDING, STATUS.CONFIRMED];

const appointmentSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    provider: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    start: { type: Date, required: true }, // UTC
    end: { type: Date, required: true }, // start + service duration
    priceAtBooking: { type: Number, required: true }, // snapshot (paisa) — price may change later
    status: {
      type: String,
      enum: Object.values(STATUS),
      default: STATUS.PENDING,
      required: true,
    },
    stripeSessionId: { type: String, default: null },
    paidAt: { type: Date, default: null },
    reminderSentAt: { type: Date, default: null }, // idempotency for reminders (BR-6)
    expiresAt: { type: Date, default: null }, // hold + 15 min (BR-3); null once confirmed
    cancelledBy: { type: String, enum: ['customer', 'admin', null], default: null },
  },
  { timestamps: true }
);

// THE double-booking guard (BR-4 / success criterion 3): only one LIVE booking
// may hold a given (provider, start). Cancelled/expired rows don't block
// rebooking thanks to the partial filter. This is the race backstop; the
// transaction-time conflict query (Arch §6.2) is the correctness check for
// mixed durations.
appointmentSchema.index(
  { provider: 1, start: 1 },
  { unique: true, partialFilterExpression: { status: { $in: LIVE_STATUSES } } }
);
appointmentSchema.index({ customer: 1, start: -1 });
appointmentSchema.index({ status: 1, start: 1 }); // reminder & expiry jobs

export const Appointment = mongoose.model('Appointment', appointmentSchema);
export default Appointment;
