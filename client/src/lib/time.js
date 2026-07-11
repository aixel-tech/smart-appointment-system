import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

// Single business time zone (PRD D-09). Mirrors the server's BUSINESS_TIMEZONE;
// only VITE_API_URL is allowed in the client env (SEC §6), so this is a constant.
export const BUSINESS_TZ = 'Asia/Karachi';

// Format a UTC instant (Date or ISO string) in the business time zone. The one
// display helper — never call toLocaleString ad hoc (FE §1).
export function formatInBusinessTz(value, fmt = 'EEE d MMM, HH:mm') {
  return formatInTimeZone(new Date(value), BUSINESS_TZ, fmt);
}

// The business-local calendar date ("yyyy-MM-dd") for a UTC instant.
export function businessDateStr(value) {
  return formatInTimeZone(new Date(value), BUSINESS_TZ, 'yyyy-MM-dd');
}

// The UTC [start, end) ISO bounds of a business-local calendar date — for
// "today's schedule" filters (T-062).
export function businessDayBoundsUtc(dateStr) {
  const end = new Date(`${dateStr}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 1);
  return {
    start: fromZonedTime(`${dateStr}T00:00:00`, BUSINESS_TZ).toISOString(),
    end: fromZonedTime(`${end.toISOString().slice(0, 10)}T00:00:00`, BUSINESS_TZ).toISOString(),
  };
}

// A strip of `count` business dates starting today, for the date picker.
export function upcomingDates(count = 14, from = new Date()) {
  const startStr = businessDateStr(from);
  const base = new Date(`${startStr}T00:00:00Z`);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(base);
    d.setUTCDate(d.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });
}
