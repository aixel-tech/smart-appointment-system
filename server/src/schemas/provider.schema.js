import { z } from 'zod';
import { objectId } from './common.schema.js';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

// One weekday's working window; end must be after start (compared as zero-padded
// HH:MM strings, which orders correctly).
const weeklyHourEntry = z
  .object({
    weekday: z.number().int().min(0, 'weekday 0–6').max(6, 'weekday 0–6'),
    start: z.string().regex(HHMM, 'start must be HH:MM (24h)'),
    end: z.string().regex(HHMM, 'end must be HH:MM (24h)'),
  })
  .strict()
  .refine((h) => h.start < h.end, { message: 'end must be after start', path: ['end'] });

const weeklyHours = z.array(weeklyHourEntry);
const photoUrl = z.string().trim().url('photoUrl must be a valid URL').max(500).or(z.literal(''));

export const createProviderSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(120),
    title: z.string().trim().max(120).optional(),
    photoUrl: photoUrl.optional(),
    services: z.array(objectId).optional(),
    weeklyHours: weeklyHours.optional(),
  })
  .strict();

export const updateProviderSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    title: z.string().trim().max(120).optional(),
    photoUrl: photoUrl.optional(),
    services: z.array(objectId).optional(),
    weeklyHours: weeklyHours.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'Provide at least one field to update');

// Public GET /providers?serviceId= — serviceId is required so we always scope to
// providers offering a specific service.
export const listProvidersQuerySchema = z.object({ serviceId: objectId }).strict();
