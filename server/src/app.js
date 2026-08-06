import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import mongoSanitize from 'express-mongo-sanitize';
import rateLimit from 'express-rate-limit';
import { randomUUID } from 'node:crypto';

import { env } from './config/env.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
import servicesRoutes from './routes/services.routes.js';
import providersRoutes from './routes/providers.routes.js';
import availabilityRoutes from './routes/availability.routes.js';
import appointmentsRoutes from './routes/appointments.routes.js';
import webhookRoutes from './routes/webhook.routes.js';
import adminRoutes from './routes/admin/index.js';

// Browser Origin values never include a trailing slash. Normalize the configured
// client URL so a common `.env` value such as `http://localhost:5174/` still
// matches the browser's `http://localhost:5174` Origin header.
const configuredClientOrigin = new URL(env.CLIENT_URL).origin;
const allowedOrigins = new Set([
  configuredClientOrigin,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

// Application factory. Feature routers (auth, catalog, booking, admin) mount in
// later tickets between the baseline middleware and the 404/error handlers.
export function createApp() {
  const app = express();

  // Behind Render/Vercel proxies — needed for correct client IPs (rate limiting).
  app.set('trust proxy', 1);

  // Per-request id for correlating logs (SEC §7).
  app.use((req, res, next) => {
    req.id = randomUUID();
    res.setHeader('X-Request-Id', req.id);
    next();
  });

  // Security headers (SEC §7). JSON API — helmet defaults are sufficient.
  app.use(helmet());

  // Exact-origin CORS with credentials for the refresh cookie (SEC §7).
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) return callback(null, true);
        return callback(null, false);
      },
      credentials: true,
    })
  );

  // Request logging. Skip in tests to keep output clean.
  if (env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  // Stripe webhook FIRST — it needs the raw body for signature verification, so
  // it must precede the JSON parser (SEC §5). It carries no auth and is exempt
  // from the JSON body limit / mongo-sanitize below.
  app.use('/api/v1/webhooks/stripe', webhookRoutes);

  // Body parsing with a tight size cap (SEC §7).
  app.use(express.json({ limit: '50kb' }));

  // Parse cookies so the auth routes can read the httpOnly refresh token (SEC §2.2).
  app.use(cookieParser());

  // Strip $ / . operator keys to block NoSQL operator injection (SEC §4).
  app.use(mongoSanitize());

  // Global rate limit: 300 requests / 15 min / IP (SEC §7). Tighter per-route
  // limiters (auth, booking) are layered on their routers in later tickets.
  app.use(
    '/api/v1',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
      handler: (req, res) => {
        res.status(429).json({
          error: { code: 'RATE_LIMITED', message: 'Too many requests. Please slow down.' },
        });
      },
    })
  );

  app.get('/api/v1/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  // Feature routers.
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/me', userRoutes);
  app.use('/api/v1/services', servicesRoutes);
  app.use('/api/v1/providers', providersRoutes);
  app.use('/api/v1/availability', availabilityRoutes);
  app.use('/api/v1/appointments', appointmentsRoutes);
  app.use('/api/v1/admin', adminRoutes);

  // 404 for unmatched routes, then the central error handler — always last.
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

export default createApp;
