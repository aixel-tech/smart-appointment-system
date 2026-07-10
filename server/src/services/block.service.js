import { Block } from '../models/Block.js';
import { ApiError } from '../utils/ApiError.js';

export async function createBlock(data) {
  return Block.create(data);
}

// Optional provider filter + a date-range overlap window: a block matches when it
// intersects [from, to) — i.e. start < to AND end > from (Arch §6.1 overlap).
export async function listBlocks({ providerId, from, to } = {}) {
  const filter = {};
  if (providerId) filter.provider = providerId;
  if (to) filter.start = { $lt: to };
  if (from) filter.end = { $gt: from };
  return Block.find(filter).sort({ start: 1 });
}

// Blocks are operational windows, not historical records — a real delete (D-12
// soft-delete governs services/providers/bookings, not blocks).
export async function deleteBlock(id) {
  const deleted = await Block.findByIdAndDelete(id);
  if (!deleted) throw ApiError.notFound('Block not found', 'BLOCK_NOT_FOUND');
  return deleted;
}
