import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { idParamSchema } from '../../schemas/common.schema.js';
import { createServiceSchema, updateServiceSchema } from '../../schemas/service.schema.js';
import {
  listAdminServices,
  createServiceCtrl,
  updateServiceCtrl,
} from '../../controllers/service.controller.js';

// Admin service CRUD. The parent admin router already enforces
// requireAuth + requireRole('admin'), so these routes are RBAC-guarded.
const router = Router();

router.get('/', listAdminServices);
router.post('/', validate({ body: createServiceSchema }), createServiceCtrl);
router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateServiceSchema }),
  updateServiceCtrl
);

export default router;
