import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import serviceRoutes from './services.routes.js';

// Admin router aggregator. The whole subtree is mounted behind
// requireAuth + requireRole('admin') here (SEC §3.2) — impossible to forget the
// guard on an individual admin route. Sub-routers (providers, blocks,
// appointments, stats) attach in their own tickets.
const router = Router();

router.use(requireAuth, requireRole('admin'));

router.use('/services', serviceRoutes);

export default router;
