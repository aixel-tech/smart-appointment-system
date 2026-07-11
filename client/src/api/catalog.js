import { api } from './client.js';

// --- Services -------------------------------------------------------------
export const listPublicServices = () => api.get('/services').then((r) => r.data.services);
export const listAdminServices = () => api.get('/admin/services').then((r) => r.data.services);
export const createService = (data) =>
  api.post('/admin/services', data).then((r) => r.data.service);
export const updateService = (id, patch) =>
  api.patch(`/admin/services/${id}`, patch).then((r) => r.data.service);

// --- Providers ------------------------------------------------------------
export const listPublicProviders = (serviceId) =>
  api.get('/providers', { params: { serviceId } }).then((r) => r.data.providers);
export const listAdminProviders = () => api.get('/admin/providers').then((r) => r.data.providers);
export const createProvider = (data) =>
  api.post('/admin/providers', data).then((r) => r.data.provider);
export const updateProvider = (id, patch) =>
  api.patch(`/admin/providers/${id}`, patch).then((r) => r.data.provider);

// --- Blocks ---------------------------------------------------------------
export const listBlocks = (params) =>
  api.get('/admin/blocks', { params }).then((r) => r.data.blocks);
export const createBlock = (data) => api.post('/admin/blocks', data).then((r) => r.data.block);
export const deleteBlock = (id) => api.delete(`/admin/blocks/${id}`).then((r) => r.data);

// --- Admin appointments + stats ------------------------------------------
export const getStats = () => api.get('/admin/stats').then((r) => r.data);
export const listAdminAppointments = (params) =>
  api.get('/admin/appointments', { params }).then((r) => r.data); // { appointments, total, page, pages }
export const adminCancelAppointment = (id) =>
  api.post(`/admin/appointments/${id}/cancel`).then((r) => r.data.appointment);
export const adminSetAppointmentStatus = (id, status) =>
  api.post(`/admin/appointments/${id}/status`, { status }).then((r) => r.data.appointment);
