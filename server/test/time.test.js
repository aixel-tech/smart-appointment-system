import { describe, it, expect } from 'vitest';
import {
  businessTimeToUtc,
  businessDayRangeUtc,
  weekdayOf,
  isSlotAligned,
  overlaps,
  addMins,
  formatInBusinessTz,
} from '../src/utils/time.js';

// vitest.config sets BUSINESS_TIMEZONE via default — Asia/Karachi (UTC+5, no DST).
describe('time utils — Asia/Karachi (UTC+5)', () => {
  it('converts business-local wall clock to UTC', () => {
    // 09:00 in Karachi is 04:00 UTC.
    expect(businessTimeToUtc('2026-08-01', '09:00').toISOString()).toBe('2026-08-01T04:00:00.000Z');
  });

  it('computes the UTC window for a business day', () => {
    const { start, end } = businessDayRangeUtc('2026-08-01');
    expect(start.toISOString()).toBe('2026-07-31T19:00:00.000Z');
    expect(end.toISOString()).toBe('2026-08-01T19:00:00.000Z');
  });

  it('reports the calendar weekday', () => {
    expect(weekdayOf('2026-08-01')).toBe(6); // Saturday
    expect(weekdayOf('2026-08-02')).toBe(0); // Sunday
  });

  it('checks 30-min slot alignment', () => {
    expect(isSlotAligned(businessTimeToUtc('2026-08-01', '09:00'))).toBe(true);
    expect(isSlotAligned(businessTimeToUtc('2026-08-01', '09:30'))).toBe(true);
    expect(isSlotAligned(new Date('2026-08-01T09:15:00.000Z'))).toBe(false);
  });

  it('formats a UTC instant in the business time zone', () => {
    expect(formatInBusinessTz(new Date('2026-08-01T04:00:00.000Z'), 'HH:mm')).toBe('09:00');
  });
});

describe('overlap predicate', () => {
  const t = (h, m = 0) => new Date(Date.UTC(2026, 7, 1, h, m));

  it('detects overlapping and touching intervals', () => {
    expect(overlaps(t(9), t(10), t(9, 30), t(10, 30))).toBe(true); // partial
    expect(overlaps(t(9), t(11), t(9, 30), t(10))).toBe(true); // contained
    expect(overlaps(t(9), t(10), t(10), t(11))).toBe(false); // touching edge, no overlap
    expect(overlaps(t(9), t(10), t(11), t(12))).toBe(false); // disjoint
  });
});

describe('generic TZ (DST sanity — America/New_York)', () => {
  it('applies the correct offset across the spring-forward boundary', () => {
    // Before DST (EST, UTC-5): 09:00 → 14:00 UTC.
    expect(businessTimeToUtc('2026-03-01', '09:00', 'America/New_York').toISOString()).toBe(
      '2026-03-01T14:00:00.000Z'
    );
    // After DST (EDT, UTC-4): 09:00 → 13:00 UTC.
    expect(businessTimeToUtc('2026-03-15', '09:00', 'America/New_York').toISOString()).toBe(
      '2026-03-15T13:00:00.000Z'
    );
  });
});

describe('addMins', () => {
  it('adds minutes to a Date', () => {
    expect(addMins(new Date('2026-08-01T09:00:00Z'), 90).toISOString()).toBe(
      '2026-08-01T10:30:00.000Z'
    );
  });
});
