import { z } from 'zod';

// Profile update (T-014): only name and phone are mutable. `.strict()` rejects
// any other key — notably `email` and `role`, which are immutable via the API
// (SEC §3) — with a 400 VALIDATION_ERROR rather than silently dropping it.
export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(120).optional(),
    phone: z.string().trim().max(30).optional(),
  })
  .strict();
