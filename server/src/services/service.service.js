import { Service } from '../models/Service.js';
import { ApiError } from '../utils/ApiError.js';

export async function createService(data) {
  return Service.create(data);
}

// activeOnly=true powers the public catalog (deactivated services hidden, BR-8);
// admins see everything.
export async function listServices({ activeOnly = false } = {}) {
  const filter = activeOnly ? { isActive: true } : {};
  return Service.find(filter).sort({ createdAt: -1 });
}

export async function getServiceById(id) {
  const service = await Service.findById(id);
  if (!service) throw ApiError.notFound('Service not found', 'SERVICE_NOT_FOUND');
  return service;
}

// Edit or soft-delete (isActive toggle) — nothing is ever hard-deleted (D-12).
export async function updateService(id, patch) {
  const service = await getServiceById(id);
  Object.assign(service, patch);
  await service.save();
  return service;
}
