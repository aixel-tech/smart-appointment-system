import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import serviceRoutes from './services.routes.js';
import providerRoutes from './providers.routes.js';
import blockRoutes from './blocks.routes.js';
import appointmentRoutes from './appointments.routes.js';

// Admin router aggregator. The whole subtree is mounted behind
// requireAuth + requireRole('admin') here (SEC §3.2) — impossible to forget the
// guard on an individual admin route. Sub-routers (providers, blocks,
// appointments, stats) attach in their own tickets.
const router = Router();

router.use(requireAuth, requireRole('admin'));

router.use('/services', serviceRoutes);
router.use('/providers', providerRoutes);
router.use('/blocks', blockRoutes);
router.use('/', appointmentRoutes); // /admin/appointments, /admin/stats

export default router;
