import { z } from 'zod';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

// Service form (rupees in the UI; converted to paisa before the API call).
export const serviceFormSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  description: z.string().trim().max(2000).optional(),
  durationMinutes: z.coerce
    .number()
    .refine((v) => [30, 60, 90, 120].includes(v), 'Choose a duration'),
  price: z.coerce.number({ invalid_type_error: 'Enter a price' }).min(0, 'Price cannot be negative'),
});

// Provider form. weeklyHours is assembled by the WeeklyHoursEditor, validated here.
export const providerFormSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  title: z.string().trim().max(120).optional(),
  photoUrl: z.string().trim().url('Enter a valid URL').max(500).optional().or(z.literal('')),
  services: z.array(z.string()).optional(),
  weeklyHours: z
    .array(
      z
        .object({
          weekday: z.number().int().min(0).max(6),
          start: z.string().regex(HHMM, 'HH:MM'),
          end: z.string().regex(HHMM, 'HH:MM'),
        })
        .refine((h) => h.start < h.end, { message: 'End must be after start', path: ['end'] })
    )
    .optional(),
});

// Block form: separate date + times combined into ISO instants before the call.
export const blockFormSchema = z
  .object({
    provider: z.string().min(1, 'Choose a provider'),
    date: z.string().min(1, 'Pick a date'),
    start: z.string().regex(HHMM, 'HH:MM'),
    end: z.string().regex(HHMM, 'HH:MM'),
    reason: z.string().trim().max(200).optional(),
  })
  .refine((b) => b.start < b.end, { message: 'End must be after start', path: ['end'] });
