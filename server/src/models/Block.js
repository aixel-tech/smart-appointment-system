import mongoose from 'mongoose';

// Block model (Arch §4.4). An admin-created unavailability window for a provider
// (holiday, lunch). Removes overlapping candidate slots from future availability.
const blockSchema = new mongoose.Schema(
  {
    provider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Provider',
      required: true,
      index: true,
    },
    start: { type: Date, required: true }, // UTC
    end: { type: Date, required: true }, // UTC
    reason: { type: String, trim: true, maxlength: 200, default: '' },
  },
  { timestamps: true }
);

blockSchema.pre('validate', function validateRange(next) {
  if (this.start && this.end && this.end <= this.start) {
    this.invalidate('end', 'end must be after start');
  }
  next();
});

export const Block = mongoose.model('Block', blockSchema);
export default Block;
