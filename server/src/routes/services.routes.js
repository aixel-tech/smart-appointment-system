import { Router } from 'express';
import { listPublicServices } from '../controllers/service.controller.js';

// Public catalog: GET /api/v1/services → active services only.
const router = Router();
router.get('/', listPublicServices);

export default router;
