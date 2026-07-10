import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createService,
  listServices,
  updateService,
} from '../services/service.service.js';

// Public: active services only (booking catalog).
export const listPublicServices = asyncHandler(async (req, res) => {
  const services = await listServices({ activeOnly: true });
  res.json({ services });
});

// Admin: all services incl. deactivated.
export const listAdminServices = asyncHandler(async (req, res) => {
  const services = await listServices();
  res.json({ services });
});

export const createServiceCtrl = asyncHandler(async (req, res) => {
  const service = await createService(req.body);
  res.status(201).json({ service });
});

export const updateServiceCtrl = asyncHandler(async (req, res) => {
  const service = await updateService(req.params.id, req.body);
  res.json({ service });
});
