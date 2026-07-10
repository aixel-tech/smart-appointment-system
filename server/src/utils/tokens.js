import jwt from 'jsonwebtoken';
import { createHash } from 'node:crypto';
import { env } from '../config/env.js';

// Split-token config (SEC §2.2): short-lived access JWT in memory, long-lived
// refresh JWT in an httpOnly cookie. Separate signing secrets.
export const ACCESS_TTL = '15m';
export const REFRESH_TTL = '7d';
export const REFRESH_COOKIE_NAME = 'refreshToken';
export const REFRESH_COOKIE_PATH = '/api/v1/auth';
const REFRESH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function signAccessToken(user) {
  return jwt.sign({ role: user.role }, env.JWT_ACCESS_SECRET, {
    subject: String(user._id),
    expiresIn: ACCESS_TTL,
  });
}

export function signRefreshToken(user) {
  return jwt.sign({}, env.JWT_REFRESH_SECRET, {
    subject: String(user._id),
    expiresIn: REFRESH_TTL,
  });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET);
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, env.JWT_REFRESH_SECRET);
}

// Refresh tokens are stored only as a hash (SEC §2.2) so a DB leak can't replay
// them. sha256 is fine here — the token itself is a high-entropy signed JWT.
export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

// Cookie options for the refresh token. Secure only in production so local dev
// over http works; SameSite=Strict + httpOnly guard against CSRF and XSS theft.
export function refreshCookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: REFRESH_COOKIE_PATH,
    maxAge: REFRESH_MAX_AGE_MS,
  };
}
