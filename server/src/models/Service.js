import mongoose from 'mongoose';

// Service model (Arch §4.2). A bookable offering. Soft-deleted via isActive
// (D-12) so deactivating hides it from booking but preserves history (BR-8).
const serviceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    // 30-min slot granularity (BR-1) — durations must be multiples of 30.
    durationMinutes: {
      type: Number,
      required: true,
      enum: { values: [30, 60, 90, 120], message: 'Duration must be 30, 60, 90, or 120 minutes' },
    },
    // Integer amount in the smallest currency unit (paisa) — no floats.
    price: {
      type: Number,
      required: true,
      min: [0, 'Price cannot be negative'],
      validate: { validator: Number.isInteger, message: 'Price must be an integer (paisa)' },
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Service = mongoose.model('Service', serviceSchema);
export default Service;
