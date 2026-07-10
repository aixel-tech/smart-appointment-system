import { z } from 'zod';

// Register: unknown keys (notably `role`) are dropped by Zod's default strip,
// and the controller hard-codes role:'customer' server-side — so a `role:admin`
// in the body is ignored, never escalating (SEC §3.1, T-010 AC). Defense in
// depth: even if strip changed, the server value always wins.
export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(200),
  phone: z.string().trim().max(30).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required').max(200),
});
