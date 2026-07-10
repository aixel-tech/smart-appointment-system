import { asyncHandler } from '../utils/asyncHandler.js';
import { registerUser, loginUser, issueTokens } from '../services/auth.service.js';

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
