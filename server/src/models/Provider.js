import mongoose from 'mongoose';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/; // 00:00–23:59, zero-padded.

// One weekday's working window in business-local time (Arch §4.3). start/end are
// "HH:MM" strings; the availability service (T-031) converts them to UTC per date.
const weeklyHoursSchema = new mongoose.Schema(
  {
    weekday: {
      type: Number,
      required: true,
      min: [0, 'weekday must be 0 (Sun)–6 (Sat)'],
      max: [6, 'weekday must be 0 (Sun)–6 (Sat)'],
      validate: { validator: Number.isInteger, message: 'weekday must be an integer 0–6' },
    },
    start: { type: String, required: true, match: [HHMM, 'start must be HH:MM (24h)'] },
    end: { type: String, required: true, match: [HHMM, 'end must be HH:MM (24h)'] },
  },
  { _id: false }
);

// Zero-padded HH:MM compares correctly as plain strings, so start < end works.
weeklyHoursSchema.pre('validate', function validateRange(next) {
  if (this.start && this.end && this.start >= this.end) {
    this.invalidate('end', 'end time must be after start time');
  }
  next();
});

// Provider model (Arch §4.3). A staff member who performs services and has
// weekly working hours. Providers do not log in (D-02) — they are data records.
const providerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    title: { type: String, trim: true, maxlength: 120, default: '' },
    photoUrl: { type: String, trim: true, default: '' }, // plain URL; no uploads in MVP
    services: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Service' }],
    weeklyHours: { type: [weeklyHoursSchema], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Provider = mongoose.model('Provider', providerSchema);
export default Provider;
