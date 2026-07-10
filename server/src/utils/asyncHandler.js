// Wrap an async route handler so rejected promises reach the central error
// handler instead of crashing the process (Express 4 doesn't catch these).
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export default asyncHandler;
