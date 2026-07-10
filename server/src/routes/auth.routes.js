import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { registerSchema, loginSchema } from '../schemas/auth.schema.js';
import { register, login, refresh, logout } from '../controllers/auth.controller.js';

// Auth routes. The credential endpoints carry a tight 10/15min limiter (T-012,
// SEC §7). Refresh + logout read the refresh token from the httpOnly cookie (no
// body), so they need no validate() — cookie-parser is mounted in app.js.
const router = Router();

router.post('/register', authLimiter, validate({ body: registerSchema }), register);
router.post('/login', authLimiter, validate({ body: loginSchema }), login);
router.post('/refresh', refresh);
router.post('/logout', logout);

export default router;
