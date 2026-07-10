import mongoose from 'mongoose';

// User model (Arch §4.1). Secret fields use `select: false` so they never leak
// through ordinary queries or JSON responses (SEC §8) — callers must opt in with
// `.select('+passwordHash')` when they genuinely need them (login, refresh).
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true, select: false },
    phone: { type: String, trim: true },
    role: {
      type: String,
      enum: ['customer', 'admin'],
      default: 'customer', // admin only via seed (D-16); never from a request body
    },
    refreshTokenHash: { type: String, select: false, default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Never serialize secrets even if a query accidentally selected them.
userSchema.set('toJSON', {
  transform(doc, ret) {
    delete ret.passwordHash;
    delete ret.refreshTokenHash;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
export default User;
