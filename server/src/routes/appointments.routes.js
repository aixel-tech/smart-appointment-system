import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createBookingSchema } from '../schemas/appointment.schema.js';
import { createBookingCtrl } from '../controllers/appointment.controller.js';

// Customer booking routes (mine / cancel / reschedule arrive in T-033). All
// require a session; ownership is enforced per-resource in the service layer.
const router = Router();
router.use(requireAuth);

router.post('/', validate({ body: createBookingSchema }), createBookingCtrl);

export default router;
