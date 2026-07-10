import { forwardRef } from 'react';

// Labelled input wired for react-hook-form: pass `register('field')` spread onto
// it plus an `error` message string (FE §4). Uses forwardRef so RHF's ref lands
// on the underlying input.
export const FormField = forwardRef(function FormField(
  { label, error, id, className = '', ...props },
  ref
) {
  const inputId = id ?? props.name;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-slate-700 mb-1">
          {label}
        </label>
      )}
      <input
        id={inputId}
        ref={ref}
        aria-invalid={error ? 'true' : undefined}
        className={`w-full rounded-lg border px-3 py-2 text-sm text-slate-900 placeholder-slate-400
          focus:outline-none focus:ring-2 focus:ring-primary
          ${error ? 'border-red-500' : 'border-slate-300'}`}
        {...props}
      />
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
});

export default FormField;
