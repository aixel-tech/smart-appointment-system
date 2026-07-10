import { asyncHandler } from '../utils/asyncHandler.js';
import { updateUserProfile } from '../services/user.service.js';

// req.user is loaded by requireAuth; toJSON strips the secret fields.
export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({ user: req.user });
});

export const updateMe = asyncHandler(async (req, res) => {
  const user = await updateUserProfile(req.user, req.body);
  res.status(200).json({ user });
});
