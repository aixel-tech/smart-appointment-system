import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken } from '../utils/tokens.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// requireAuth (SEC §3.2): verify the access JWT from the Authorization header,
// load the user, and reject inactive accounts. On success attaches req.user so
// downstream handlers and requireRole can use it. Any failure is a generic 401 —
// we never distinguish "no token" from "bad token" from "gone user".
export const requireAuth = asyncHandler(async (req, res, next) => {
  const unauth = ApiError.unauthorized('Authentication required', 'UNAUTHORIZED');

  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw unauth;

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw unauth;
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw unauth;

  req.user = user;
  next();
});

// requireRole (SEC §3.2): restrict a route to the given role(s). Must run after
// requireAuth. Mount it on a whole router (e.g. /admin) so it can't be forgotten
// on a single route. 403 on mismatch — Express catches the sync throw.
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw ApiError.forbidden(
        'You do not have permission to perform this action.',
        'FORBIDDEN'
      );
    }
    next();
  };
}
