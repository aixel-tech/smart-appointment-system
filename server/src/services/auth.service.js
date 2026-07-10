import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
  refreshCookieOptions,
  clearRefreshCookie,
  REFRESH_COOKIE_NAME,
} from '../utils/tokens.js';

const BCRYPT_COST = 12; // SEC §2.1

// Create a customer account. Role is fixed server-side — the caller cannot set
// it (SEC §3.1). Duplicate email → 409 (also backstopped by the unique index).
export async function registerUser({ name, email, password, phone }) {
  const existing = await User.findOne({ email });
  if (existing) {
    throw ApiError.conflict('An account with this email already exists.', 'EMAIL_TAKEN');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  try {
    return await User.create({ name, email, password: undefined, passwordHash, phone, role: 'customer' });
  } catch (err) {
    if (err?.code === 11000) {
      throw ApiError.conflict('An account with this email already exists.', 'EMAIL_TAKEN');
    }
    throw err;
  }
}

// Verify credentials. Errors are ALWAYS generic so we never reveal whether an
// email exists (SEC §2.1). Inactive accounts also get the generic error.
export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const genericError = ApiError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');

  if (!user || !user.isActive) throw genericError;

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) throw genericError;

  return user;
}

// Issue an access token (returned to the client) and a refresh token (set as an
// httpOnly cookie), storing only the refresh token's hash on the user for later
// rotation/revocation (SEC §2.2). Shared by register, login, and refresh.
export async function issueTokens(user, res) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  user.refreshTokenHash = hashToken(refreshToken);
  await user.save();

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, refreshCookieOptions());
  return accessToken;
}

// Refresh rotation (SEC §2.2): verify the presented refresh JWT, match it
// against the hash on file, and issue a brand-new pair (rotating the stored
// hash so the old refresh token is dead). Any mismatch is treated as
// theft/replay: we clear the stored hash to revoke the whole family. Every
// failure returns the same generic error and clears the cookie.
export async function rotateRefreshToken(token, res) {
  const invalid = ApiError.unauthorized(
    'Your session has expired. Please log in again.',
    'INVALID_REFRESH'
  );

  if (!token) throw invalid;

  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    clearRefreshCookie(res);
    throw invalid;
  }

  const user = await User.findById(payload.sub).select('+refreshTokenHash');
  if (!user || !user.isActive) {
    clearRefreshCookie(res);
    throw invalid;
  }

  // Presented token doesn't match the one on file → revoke the family so a
  // stolen/replayed token can never be exchanged again (SEC §2.2).
  if (!user.refreshTokenHash || user.refreshTokenHash !== hashToken(token)) {
    user.refreshTokenHash = null;
    await user.save();
    clearRefreshCookie(res);
    throw invalid;
  }

  const accessToken = await issueTokens(user, res); // rotates hash + sets cookie
  return { accessToken, user };
}

// Logout: null the stored refresh hash (best-effort — an invalid/expired token
// has nothing to revoke) and always clear the cookie.
export async function logoutUser(token, res) {
  if (token) {
    try {
      const payload = verifyRefreshToken(token);
      await User.findByIdAndUpdate(payload.sub, { refreshTokenHash: null });
    } catch {
      // Unverifiable token — nothing to revoke; still clear the cookie below.
    }
  }
  clearRefreshCookie(res);
}
