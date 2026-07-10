import cron from 'node-cron';
import { Appointment, STATUS } from '../models/Appointment.js';
import { addMins } from '../utils/time.js';
import { onBookingReminder } from '../services/notification.hooks.js';
import { env } from '../config/env.js';

// Send the one reminder per booking (BR-6). Targets confirmed appointments whose
// start falls in a ±60-min window around the reminder offset (default 24h; shrink
// REMINDER_OFFSET_MINUTES for the demo). reminderSentAt is the idempotency guard:
// stamped BEFORE sending so a retry never double-reminds. Cancelled bookings are
// excluded by the confirmed-status filter. Returns the number reminded.
export async function sendReminders(now = new Date()) {
  const offset = env.REMINDER_OFFSET_MINUTES;
  const due = await Appointment.find({
    status: STATUS.CONFIRMED,
    reminderSentAt: null,
    start: { $gte: addMins(now, offset - 60), $lte: addMins(now, offset + 60) },
  });

  let sent = 0;
  for (const appt of due) {
    appt.reminderSentAt = now;
    await appt.save();
    onBookingReminder(appt); // fire-and-forget
    sent += 1;
  }
  return sent;
}

// Every 15 minutes (Arch §6.4). Errors logged, never thrown.
export function startRemindersJob() {
  return cron.schedule('*/15 * * * *', async () => {
    try {
      const count = await sendReminders();
      if (count > 0) console.log(`[sendReminders] sent ${count} reminder(s)`);
    } catch (err) {
      console.error('[sendReminders] job failed:', err.message);
    }
  });
}

export default startRemindersJob;
