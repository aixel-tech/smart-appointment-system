import { z } from 'zod';
import mongoose from 'mongoose';

// Reusable ObjectId validator — rejects malformed ids at the edge so they never
// reach Mongoose as a cast-error 500 or an injection probe (SEC §4).
export const objectId = z
  .string()
  .refine((v) => mongoose.Types.ObjectId.isValid(v), 'Invalid id');

// `:id` route param, strict.
export const idParamSchema = z.object({ id: objectId }).strict();
