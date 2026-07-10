import { ApiError } from '../utils/ApiError.js';

// Request validation middleware (SEC §4). Pass a config of Zod schemas keyed by
// the request segment they validate:
//
//   validate({ body: registerSchema, query: listSchema, params: idSchema })
//
// Each present segment is parsed and REPLACED with the parsed (and coerced,
// stripped) value, so downstream code sees only clean, typed data. Schemas are
// expected to be `.strict()` so unknown keys are rejected. On failure a single
// 400 VALIDATION_ERROR is thrown carrying field-level `details`.
export function validate(schemas) {
  return (req, res, next) => {
    const details = [];

    for (const segment of ['body', 'query', 'params']) {
      const schema = schemas[segment];
      if (!schema) continue;

      const result = schema.safeParse(req[segment]);
      if (result.success) {
        req[segment] = result.data;
      } else {
        for (const issue of result.error.issues) {
          details.push({
            field: [segment, ...issue.path].join('.'),
            message: issue.message,
          });
        }
      }
    }

    if (details.length > 0) {
      const err = ApiError.badRequest('Validation failed', 'VALIDATION_ERROR');
      err.details = details;
      return next(err);
    }

    return next();
  };
}

export default validate;
