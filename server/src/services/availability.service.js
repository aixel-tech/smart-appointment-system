import { Service } from '../models/Service.js';
import { Provider } from '../models/Provider.js';
import { Block } from '../models/Block.js';
import { Appointment, LIVE_STATUSES } from '../models/Appointment.js';
import { ApiError } from '../utils/ApiError.js';
import {
  businessTimeToUtc,
  businessDayRangeUtc,
  weekdayOf,
  overlaps,
  addMins,
  SLOT_MINUTES,
} from '../utils/time.js';

export const MAX_HORIZON_DAYS = 60; // BR-5

// Compute free start times for a provider+service on a business-local date
// (Arch §6.1). `now` is injectable so the past/horizon filters are testable.
export async function getAvailability({ providerId, serviceId, date, now = new Date() }) {
  const service = await Service.findById(serviceId);
  if (!service || !service.isActive) {
    throw ApiError.notFound('Service not available', 'SERVICE_NOT_FOUND');
  }
  const provider = await Provider.findById(providerId);
  if (!provider || !provider.isActive) {
    throw ApiError.notFound('Provider not available', 'PROVIDER_NOT_FOUND');
  }

  // Provider must actually offer this service.
  const offersService = provider.services.some((id) => String(id) === String(serviceId));
  if (!offersService) return { slots: [] };

  const duration = service.durationMinutes;
  const windows = provider.weeklyHours.filter((h) => h.weekday === weekdayOf(date));
  if (windows.length === 0) return { slots: [] };

  // Candidate starts: every 30 min within each window where the whole service
  // fits before the window closes (start + duration ≤ end).
  const candidates = [];
  for (const w of windows) {
    const winStart = businessTimeToUtc(date, w.start);
    const winEnd = businessTimeToUtc(date, w.end);
    for (let s = winStart; addMins(s, duration) <= winEnd; s = addMins(s, SLOT_MINUTES)) {
      candidates.push(s);
    }
  }

  // Blocks + live bookings intersecting the day free-block candidate slots.
  const { start: dayStart, end: dayEnd } = businessDayRangeUtc(date);
  const [blocks, appts] = await Promise.all([
    Block.find({ provider: providerId, start: { $lt: dayEnd }, end: { $gt: dayStart } }),
    Appointment.find({
      provider: providerId,
      status: { $in: LIVE_STATUSES },
      start: { $lt: dayEnd },
      end: { $gt: dayStart },
    }),
  ]);
  const busy = [...blocks, ...appts].map((b) => ({ start: b.start, end: b.end }));

  const horizon = addMins(now, MAX_HORIZON_DAYS * 24 * 60);

  const slots = candidates.filter((slotStart) => {
    if (slotStart <= now) return false; // not in the past
    if (slotStart > horizon) return false; // within the 60-day horizon (BR-5)
    const slotEnd = addMins(slotStart, duration);
    return !busy.some((b) => overlaps(slotStart, slotEnd, b.start, b.end));
  });

  return { slots: slots.map((d) => d.toISOString()) };
}
