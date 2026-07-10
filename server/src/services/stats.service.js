import { Appointment, STATUS } from '../models/Appointment.js';
import {
  formatInBusinessTz,
  businessDayRangeUtc,
  weekdayOf,
  addDaysStr,
  firstOfMonthStr,
  firstOfNextMonthStr,
} from '../utils/time.js';

// Statuses that count as real (non-cancelled, non-expired, non-pending) bookings.
const COUNTED = [STATUS.CONFIRMED, STATUS.COMPLETED, STATUS.NO_SHOW];

// Dashboard stats (Arch §5 GET /admin/stats). All windows are computed in the
// business time zone (D-09); `now` is injectable for tests. Revenue sums the
// priceAtBooking snapshot of paid bookings by paidAt.
export async function getStats(now = new Date()) {
  const todayStr = formatInBusinessTz(now, 'yyyy-MM-dd');
  const today = businessDayRangeUtc(todayStr);

  const weekStartStr = addDaysStr(todayStr, -weekdayOf(todayStr)); // Sunday of this week
  const weekStart = businessDayRangeUtc(weekStartStr).start;
  const weekEnd = businessDayRangeUtc(addDaysStr(weekStartStr, 6)).end;

  const monthStart = businessDayRangeUtc(firstOfMonthStr(todayStr)).start;
  const monthEnd = businessDayRangeUtc(firstOfNextMonthStr(todayStr)).start;

  const seriesFromStr = addDaysStr(todayStr, -29);
  const seriesFrom = businessDayRangeUtc(seriesFromStr).start;

  const [todayCount, weekCount, revenueAgg, seriesRows] = await Promise.all([
    Appointment.countDocuments({ status: { $in: COUNTED }, start: { $gte: today.start, $lt: today.end } }),
    Appointment.countDocuments({ status: { $in: COUNTED }, start: { $gte: weekStart, $lt: weekEnd } }),
    Appointment.aggregate([
      { $match: { status: { $in: COUNTED }, paidAt: { $gte: monthStart, $lt: monthEnd } } },
      { $group: { _id: null, revenue: { $sum: '$priceAtBooking' } } },
    ]),
    Appointment.find({ status: { $in: COUNTED }, start: { $gte: seriesFrom, $lt: today.end } })
      .select('start priceAtBooking')
      .lean(),
  ]);

  // Bucket the last 30 business days (oldest → today).
  const buckets = new Map();
  for (let i = 29; i >= 0; i -= 1) {
    const d = addDaysStr(todayStr, -i);
    buckets.set(d, { date: d, bookings: 0, revenue: 0 });
  }
  for (const row of seriesRows) {
    const d = formatInBusinessTz(row.start, 'yyyy-MM-dd');
    const bucket = buckets.get(d);
    if (bucket) {
      bucket.bookings += 1;
      bucket.revenue += row.priceAtBooking ?? 0;
    }
  }

  return {
    todayCount,
    weekCount,
    monthRevenue: revenueAgg[0]?.revenue ?? 0,
    last30Days: [...buckets.values()],
  };
}
