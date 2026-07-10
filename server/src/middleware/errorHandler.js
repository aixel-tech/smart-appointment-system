import { ApiError } from '../utils/ApiError.js';

// 404 for any unmatched route — returns the same envelope as everything else.
export function notFound(req, res) {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: `Cannot ${req.method} ${req.originalUrl}` },
  });
}

// Central error handler (SEC §7): one envelope out, full detail logged
// server-side, and NEVER a stack trace or Mongoose internals to the client.
// eslint-disable-next-line no-unused-vars -- Express needs the 4-arg signature
export function errorHandler(err, req, res, next) {
  // Known, intentional errors carry their own status + code.
  if (err instanceof ApiError) {
    if (err.statusCode >= 500) {
      console.error(`[${req.id ?? '-'}] ${err.code}:`, err);
    }
    const envelope = { code: err.code, message: err.message };
    // Field-level validation errors travel in `details` for form mapping (FE §5.5).
    if (err.details) envelope.details = err.details;
    return res.status(err.statusCode).json({ error: envelope });
  }

  // Anything else is unexpected: log it in full, return a generic 500.
  console.error(`[${req.id ?? '-'}] Unhandled error:`, err);
  return res.status(500).json({
    error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.' },
  });
}

export default errorHandler;
