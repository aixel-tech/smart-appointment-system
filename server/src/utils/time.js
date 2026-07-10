import { fromZonedTime, formatInTimeZone } from 'date-fns-tz';
import { addMinutes } from 'date-fns';
import { env } from '../config/env.js';

// Time helpers (Arch §9, D-09). Everything is stored/compared in UTC; conversion
// to/from the single business time zone happens only at the edges. Pure functions
// so the availability + booking logic is unit-testable without a DB.
export const SLOT_MINUTES = 30; // BR-1 granularity.
const TZ = () => env.BUSINESS_TIMEZONE;

// Business-local wall clock ("YYYY-MM-DD" + "HH:MM") → UTC Date. DST-correct via
// date-fns-tz (N/A for Asia/Karachi, but the helper is generic).
export function businessTimeToUtc(dateStr, timeStr, tz = TZ()) {
  return fromZonedTime(`${dateStr}T${timeStr}:00`, tz);
}

// Parse a calendar date as a UTC instant (JS date-only parsing is UTC; date-fns
// parseISO is LOCAL, which would make weekday/next-day process-TZ-dependent).
const utcMidnight = (dateStr) => new Date(`${dateStr}T00:00:00Z`);

const nextDay = (dateStr) => {
  const d = utcMidnight(dateStr);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

// The UTC [start, end) window covering a business-local calendar date.
export function businessDayRangeUtc(dateStr, tz = TZ()) {
  return {
    start: fromZonedTime(`${dateStr}T00:00:00`, tz),
    end: fromZonedTime(`${nextDay(dateStr)}T00:00:00`, tz),
  };
}

// Weekday (0=Sun…6=Sat) of a calendar date — matches Provider.weeklyHours.weekday.
export function weekdayOf(dateStr) {
  return utcMidnight(dateStr).getUTCDay();
}

// Calendar-date string arithmetic (UTC, process-TZ-independent) — used by the
// stats windows (T-061).
export function addDaysStr(dateStr, n) {
  const d = utcMidnight(dateStr);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function firstOfMonthStr(dateStr) {
  return `${dateStr.slice(0, 8)}01`;
}

export function firstOfNextMonthStr(dateStr) {
  const d = utcMidnight(firstOfMonthStr(dateStr));
  d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString().slice(0, 10);
}

// True when a UTC instant sits on the 30-min slot grid (seconds/ms zero). Whole-
// and half-hour TZ offsets both preserve this against business-local :00/:30.
export function isSlotAligned(date, slotMinutes = SLOT_MINUTES) {
  return (
    date.getUTCSeconds() === 0 &&
    date.getUTCMilliseconds() === 0 &&
    date.getUTCMinutes() % slotMinutes === 0
  );
}

// Half-open overlap test (Arch §6.1): [aStart,aEnd) intersects [bStart,bEnd).
export function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

export function addMins(date, minutes) {
  return addMinutes(date, minutes);
}

// Format a UTC instant in the business time zone (emails, admin lists).
export function formatInBusinessTz(date, fmt = 'yyyy-MM-dd HH:mm', tz = TZ()) {
  return formatInTimeZone(date, tz, fmt);
}
