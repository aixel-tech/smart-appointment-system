import { startExpirePendingJob } from './expirePending.js';

// Start all in-process cron jobs (Arch §1 — no separate worker at MVP scale).
// Called from server.js after the DB connects; not wired into the app factory,
// so tests exercise the job logic directly instead of on a timer.
export function startJobs() {
  startExpirePendingJob();
  // sendReminders (T-051) starts here too.
  console.log('Background jobs started');
}

export default startJobs;
