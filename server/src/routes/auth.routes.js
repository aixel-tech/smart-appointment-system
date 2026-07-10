import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { registerSchema, loginSchema } from '../schemas/auth.schema.js';
import { register, login } from '../controllers/auth.controller.js';

// Auth routes. Per-route rate limiting (10/15min) is added in T-012, refresh +
// logout in T-011.
const router = Router();

router.post('/register', validate({ body: registerSchema }), register);
router.post('/login', validate({ body: loginSchema }), login);

export default router;
