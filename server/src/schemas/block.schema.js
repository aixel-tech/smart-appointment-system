import { z } from 'zod';
import { objectId } from './common.schema.js';

// Blocks carry UTC instants; z.coerce.date() accepts ISO 8601 strings and
// range-checks after (SEC §4 — no unchecked new Date(userString)).
export const createBlockSchema = z
  .object({
    provider: objectId,
    start: z.coerce.date(),
    end: z.coerce.date(),
    reason: z.string().trim().max(200).optional(),
  })
  .strict()
  .refine((b) => b.end > b.start, { message: 'end must be after start', path: ['end'] });

// Optional provider + date-range filter. from/to bound an overlap window.
export const listBlocksQuerySchema = z
  .object({
    providerId: objectId.optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  })
  .strict();
