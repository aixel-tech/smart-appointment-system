import { Provider } from '../models/Provider.js';
import { ApiError } from '../utils/ApiError.js';

export async function createProvider(data) {
  return Provider.create(data);
}

// Public callers pass { activeOnly:true, serviceId } to get only active providers
// offering that service (BR-8). Admins list everything.
export async function listProviders({ activeOnly = false, serviceId } = {}) {
  const filter = {};
  if (activeOnly) filter.isActive = true;
  if (serviceId) filter.services = serviceId;
  return Provider.find(filter).sort({ createdAt: -1 });
}

export async function getProviderById(id) {
  const provider = await Provider.findById(id);
  if (!provider) throw ApiError.notFound('Provider not found', 'PROVIDER_NOT_FOUND');
  return provider;
}

export async function updateProvider(id, patch) {
  const provider = await getProviderById(id);
  Object.assign(provider, patch);
  await provider.save();
  return provider;
}
