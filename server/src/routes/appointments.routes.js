import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../schemas/common.schema.js';
import {
  createBookingSchema,
  rescheduleSchema,
  mineQuerySchema,
} from '../schemas/appointment.schema.js';
import {
  createBookingCtrl,
  listMineCtrl,
  cancelCtrl,
  rescheduleCtrl,
} from '../controllers/appointment.controller.js';

// Customer booking routes. All require a session; ownership is enforced
// per-resource in the service layer ({_id, customer} — SEC §3.3).
const router = Router();
router.use(requireAuth);

router.post('/', validate({ body: createBookingSchema }), createBookingCtrl);
router.get('/mine', validate({ query: mineQuerySchema }), listMineCtrl);
router.post('/:id/cancel', validate({ params: idParamSchema }), cancelCtrl);
router.post(
  '/:id/reschedule',
  validate({ params: idParamSchema, body: rescheduleSchema }),
  rescheduleCtrl
);

export default router;
