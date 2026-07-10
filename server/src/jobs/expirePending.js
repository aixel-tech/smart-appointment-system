import cron from 'node-cron';
import { Appointment, STATUS } from '../models/Appointment.js';

// Pure logic (testable without cron): flip pending_payment bookings whose hold
// has lapsed to expired (BR-3). The partial unique index then frees their slot.
// Idempotent — a second run matches nothing. Returns the number expired.
export async function expirePending(now = new Date()) {
  const res = await Appointment.updateMany(
    { status: STATUS.PENDING, expiresAt: { $lt: now } },
    { $set: { status: STATUS.EXPIRED } }
  );
  return res.modifiedCount ?? 0;
}

// Schedule the job every minute (Arch §6.4). Errors are logged, never thrown, so
// a transient DB hiccup can't crash the process.
export function startExpirePendingJob() {
  return cron.schedule('* * * * *', async () => {
    try {
      const count = await expirePending();
      if (count > 0) console.log(`[expirePending] expired ${count} stale booking(s)`);
    } catch (err) {
      console.error('[expirePending] job failed:', err.message);
    }
  });
}

export default startExpirePendingJob;
