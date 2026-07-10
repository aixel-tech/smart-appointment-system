import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { idParamSchema } from '../../schemas/common.schema.js';
import {
  adminAppointmentsQuerySchema,
  setStatusSchema,
} from '../../schemas/appointment.schema.js';
import {
  listAdminAppointmentsCtrl,
  adminCancelCtrl,
  adminSetStatusCtrl,
  statsCtrl,
} from '../../controllers/admin.appointment.controller.js';

// Admin bookings + stats (guarded by the parent admin router).
const router = Router();

router.get('/appointments', validate({ query: adminAppointmentsQuerySchema }), listAdminAppointmentsCtrl);
router.post('/appointments/:id/cancel', validate({ params: idParamSchema }), adminCancelCtrl);
router.post(
  '/appointments/:id/status',
  validate({ params: idParamSchema, body: setStatusSchema }),
  adminSetStatusCtrl
);
router.get('/stats', statsCtrl);

export default router;
