import 'dotenv/config';
import { z } from 'zod';

// Boot-time env validation (Arch §8, SEC §6). The server refuses to start when
// a required var is missing or malformed, and prints exactly which keys failed.
//
// Keys for features that arrive in later tickets (Stripe, SMTP, admin seed) are
// declared optional here and tightened to required inside their own tickets, so
// the skeleton stays bootable through early phases.
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),

  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),

  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),

  CLIENT_URL: z.string().url('CLIENT_URL must be a valid URL'),

  BUSINESS_TIMEZONE: z.string().min(1).default('Asia/Karachi'),
  REMINDER_OFFSET_MINUTES: z.coerce.number().int().positive().default(1440),

  // Tightened in their respective tickets (T-040 Stripe, T-050 SMTP, T-013 seed).
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM: z.string().optional(),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().optional(),
});

function loadEnv() {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    console.error(
      `\n✖ Invalid environment configuration. Fix these keys in server/.env:\n${issues}\n`
    );
    process.exit(1);
  }

  return result.data;
}

export const env = loadEnv();
export default env;
