import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { idParamSchema } from '../../schemas/common.schema.js';
import { createProviderSchema, updateProviderSchema } from '../../schemas/provider.schema.js';
import {
  listAdminProviders,
  createProviderCtrl,
  updateProviderCtrl,
} from '../../controllers/provider.controller.js';

// Admin provider CRUD (guarded by the parent admin router).
const router = Router();

router.get('/', listAdminProviders);
router.post('/', validate({ body: createProviderSchema }), createProviderCtrl);
router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateProviderSchema }),
  updateProviderCtrl
);

export default router;
