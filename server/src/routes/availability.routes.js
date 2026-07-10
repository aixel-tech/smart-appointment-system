import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { availabilityQuerySchema } from '../schemas/availability.schema.js';
import { getAvailabilityCtrl } from '../controllers/availability.controller.js';

// Public: GET /api/v1/availability?providerId=&serviceId=&date=
const router = Router();
router.get('/', validate({ query: availabilityQuerySchema }), getAvailabilityCtrl);

export default router;
