import { z } from 'zod';

const DURATIONS = [30, 60, 90, 120];
const durationMinutes = z
  .number()
  .int()
  .refine((v) => DURATIONS.includes(v), 'Duration must be 30, 60, 90, or 120 minutes');

// Integer amount in the smallest currency unit (paisa) — never a float (SEC §5,
// Arch §4.2). The client never sends a price for booking; this is admin catalog data.
const price = z.number().int('Price must be an integer (paisa)').min(0, 'Price cannot be negative');

export const createServiceSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(120),
    description: z.string().trim().max(2000).optional(),
    durationMinutes,
    price,
  })
  .strict();

// PATCH: every field optional (incl. the soft-delete toggle), at least one required.
export const updateServiceSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(2000).optional(),
    durationMinutes: durationMinutes.optional(),
    price: price.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'Provide at least one field to update');
