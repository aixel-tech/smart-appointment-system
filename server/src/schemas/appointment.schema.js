import { z } from 'zod';
import { objectId } from './common.schema.js';

// POST /appointments — the client sends the selected slot's ISO start (from the
// availability endpoint). No price is ever accepted (SEC §5).
export const createBookingSchema = z
  .object({
    providerId: objectId,
    serviceId: objectId,
    start: z.string().datetime({ offset: true, message: 'start must be an ISO 8601 datetime' }),
  })
  .strict();

// POST /appointments/:id/reschedule — new start for the same service/provider.
export const rescheduleSchema = z
  .object({
    start: z.string().datetime({ offset: true, message: 'start must be an ISO 8601 datetime' }),
  })
  .strict();

// GET /appointments/mine?scope=upcoming|past
export const mineQuerySchema = z
  .object({
    scope: z.enum(['upcoming', 'past']).default('upcoming'),
  })
  .strict();

// GET /admin/appointments — filters + pagination.
export const adminAppointmentsQuerySchema = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    providerId: objectId.optional(),
    status: z
      .enum(['pending_payment', 'confirmed', 'cancelled', 'completed', 'no_show', 'expired'])
      .optional(),
    page: z.coerce.number().int().positive().default(1),
  })
  .strict();

// POST /admin/appointments/:id/status
export const setStatusSchema = z
  .object({
    status: z.enum(['completed', 'no_show']),
  })
  .strict();
