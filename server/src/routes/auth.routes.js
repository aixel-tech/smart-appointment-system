import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { registerSchema, loginSchema } from '../schemas/auth.schema.js';
import { register, login, refresh, logout } from '../controllers/auth.controller.js';

// Auth routes. Per-route rate limiting (10/15min) is added in T-012. Refresh +
// logout read the refresh token from the httpOnly cookie (no body), so they need
// no validate() — cookie-parser is mounted in app.js.
const router = Router();

router.post('/register', validate({ body: registerSchema }), register);
router.post('/login', validate({ body: loginSchema }), login);
router.post('/refresh', refresh);
router.post('/logout', logout);

export default router;
