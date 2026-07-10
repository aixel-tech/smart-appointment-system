import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { idParamSchema } from '../../schemas/common.schema.js';
import { createBlockSchema, listBlocksQuerySchema } from '../../schemas/block.schema.js';
import {
  listBlocksCtrl,
  createBlockCtrl,
  deleteBlockCtrl,
} from '../../controllers/block.controller.js';

// Admin blocked-time management (guarded by the parent admin router).
const router = Router();

router.get('/', validate({ query: listBlocksQuerySchema }), listBlocksCtrl);
router.post('/', validate({ body: createBlockSchema }), createBlockCtrl);
router.delete('/:id', validate({ params: idParamSchema }), deleteBlockCtrl);

export default router;
