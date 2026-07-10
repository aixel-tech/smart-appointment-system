import { asyncHandler } from '../utils/asyncHandler.js';
import { getAvailability } from '../services/availability.service.js';

export const getAvailabilityCtrl = asyncHandler(async (req, res) => {
  const { providerId, serviceId, date } = req.query;
  const result = await getAvailability({ providerId, serviceId, date });
  res.json(result);
});
