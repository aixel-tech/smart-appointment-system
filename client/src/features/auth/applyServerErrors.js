import { parseApiError } from '../../lib/apiError.js';

// Map an API failure onto a react-hook-form: field-level `details` (e.g.
// "body.password") land on their fields; anything else becomes a form-level
// `root` error (FE §5.5). Returns the parsed error for optional toasting.
export function applyServerErrors(error, setError) {
  const parsed = parseApiError(error);

  if (parsed.details.length > 0) {
    for (const { field, message } of parsed.details) {
      const name = field.replace(/^body\./, '');
      setError(name, { type: 'server', message });
    }
  } else {
    setError('root', { type: 'server', message: parsed.message });
  }

  return parsed;
}
