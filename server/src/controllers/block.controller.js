import { asyncHandler } from '../utils/asyncHandler.js';
import { createBlock, listBlocks, deleteBlock } from '../services/block.service.js';

export const listBlocksCtrl = asyncHandler(async (req, res) => {
  const blocks = await listBlocks(req.query);
  res.json({ blocks });
});

export const createBlockCtrl = asyncHandler(async (req, res) => {
  const block = await createBlock(req.body);
  res.status(201).json({ block });
});

export const deleteBlockCtrl = asyncHandler(async (req, res) => {
  await deleteBlock(req.params.id);
  res.status(204).end();
});
