import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { listProvidersQuerySchema } from '../schemas/provider.schema.js';
import { listPublicProviders } from '../controllers/provider.controller.js';

// Public: GET /api/v1/providers?serviceId= → active providers offering it.
const router = Router();
router.get('/', validate({ query: listProvidersQuerySchema }), listPublicProviders);

export default router;
