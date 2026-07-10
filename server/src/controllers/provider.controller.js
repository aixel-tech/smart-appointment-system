import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createProvider,
  listProviders,
  updateProvider,
} from '../services/provider.service.js';

// Public: active providers offering the requested service.
export const listPublicProviders = asyncHandler(async (req, res) => {
  const providers = await listProviders({ activeOnly: true, serviceId: req.query.serviceId });
  res.json({ providers });
});

export const listAdminProviders = asyncHandler(async (req, res) => {
  const providers = await listProviders();
  res.json({ providers });
});

export const createProviderCtrl = asyncHandler(async (req, res) => {
  const provider = await createProvider(req.body);
  res.status(201).json({ provider });
});

export const updateProviderCtrl = asyncHandler(async (req, res) => {
  const provider = await updateProvider(req.params.id, req.body);
  res.json({ provider });
});
