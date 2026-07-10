import { asyncHandler } from '../utils/asyncHandler.js';
import {
  adminListAppointments,
  adminCancel,
  adminSetStatus,
} from '../services/appointment.service.js';
import { getStats } from '../services/stats.service.js';

export const listAdminAppointmentsCtrl = asyncHandler(async (req, res) => {
  const result = await adminListAppointments(req.query);
  res.json(result);
});

export const adminCancelCtrl = asyncHandler(async (req, res) => {
  const appointment = await adminCancel(req.params.id);
  res.json({ appointment });
});

export const adminSetStatusCtrl = asyncHandler(async (req, res) => {
  const appointment = await adminSetStatus({
    appointmentId: req.params.id,
    status: req.body.status,
  });
  res.json({ appointment });
});

export const statsCtrl = asyncHandler(async (req, res) => {
  const stats = await getStats();
  res.json(stats);
});
