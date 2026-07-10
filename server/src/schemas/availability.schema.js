import { z } from 'zod';
import { objectId } from './common.schema.js';

// GET /availability?providerId=&serviceId=&date=YYYY-MM-DD
export const availabilityQuerySchema = z
  .object({
    providerId: objectId,
    serviceId: objectId,
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD'),
  })
  .strict();
