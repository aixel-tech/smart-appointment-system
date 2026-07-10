import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import {
  signAccessToken,
  signRefreshToken,
  hashToken,
  refreshCookieOptions,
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
