import { asyncHandler } from '../utils/asyncHandler.js';
import {
  registerUser,
  loginUser,
  issueTokens,
  rotateRefreshToken,
  logoutUser,
} from '../services/auth.service.js';
import { REFRESH_COOKIE_NAME } from '../utils/tokens.js';

export const register = asyncHandler(async (req, res) => {
  const user = await registerUser(req.body);
  const accessToken = await issueTokens(user, res);
  res.status(201).json({ accessToken, user });
});

export const login = asyncHandler(async (req, res) => {
  const user = await loginUser(req.body);
  const accessToken = await issueTokens(user, res);
  res.status(200).json({ accessToken, user });
});

// Exchange the refresh cookie for a fresh access token (and a rotated refresh
// cookie). Returns the user too so the client can restore its session on load.
export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];
  const { accessToken, user } = await rotateRefreshToken(token, res);
  res.status(200).json({ accessToken, user });
});

export const logout = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];
  await logoutUser(token, res);
  res.status(204).end();
});
