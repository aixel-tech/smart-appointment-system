import { api } from './client.js';

export const getAvailability = (providerId, serviceId, date) =>
  api
    .get('/availability', { params: { providerId, serviceId, date } })
    .then((r) => r.data.slots);

export const createAppointment = (payload) =>
  api.post('/appointments', payload).then((r) => r.data); // { appointment, checkoutUrl }

export const listMyAppointments = (scope) =>
  api.get('/appointments/mine', { params: { scope } }).then((r) => r.data.appointments);

export const cancelAppointment = (id) =>
  api.post(`/appointments/${id}/cancel`).then((r) => r.data.appointment);

export const rescheduleAppointment = (id, start) =>
  api.post(`/appointments/${id}/reschedule`, { start }).then((r) => r.data.appointment);

// "Any provider" (FE-03): fetch availability for every candidate provider on the
// date, tag each slot with its provider, and return them sorted by start. For a
// specific provider it's a single fetch. Returns [{ start, providerId, providerName }].
export async function getMergedAvailability({ providerId, serviceId, date, providers }) {
  if (providerId && providerId !== 'any') {
    const slots = await getAvailability(providerId, serviceId, date);
    const name = providers.find((p) => p._id === providerId)?.name ?? '';
    return slots.map((start) => ({ start, providerId, providerName: name }));
  }

  const perProvider = await Promise.all(
    providers.map(async (p) => {
      const slots = await getAvailability(p._id, serviceId, date);
      return slots.map((start) => ({ start, providerId: p._id, providerName: p.name }));
    })
  );
  return perProvider.flat().sort((a, b) => a.start.localeCompare(b.start));
}
