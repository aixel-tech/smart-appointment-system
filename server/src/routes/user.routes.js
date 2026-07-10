import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { updateProfileSchema } from '../schemas/user.schema.js';
import { getMe, updateMe } from '../controllers/user.controller.js';

// Profile routes (T-014), mounted at /api/v1/me. Both require a valid session.
const router = Router();

router.use(requireAuth);
router.get('/', getMe);
router.patch('/', validate({ body: updateProfileSchema }), updateMe);

export default router;
