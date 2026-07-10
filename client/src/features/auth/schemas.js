import { z } from 'zod';

// Client-side schemas mirror the server auth schemas (SEC §2.1 / server
// schemas/auth.schema.js) so validation is immediate; the server re-validates.
export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(200),
  phone: z
    .string()
    .trim()
    .max(30)
    .optional()
    .or(z.literal('')),
});
