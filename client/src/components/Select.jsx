import { forwardRef } from 'react';

// Labelled <select> wired for react-hook-form (FE §4). Pass `options` as
// [{ value, label }] or provide children directly.
export const Select = forwardRef(function Select(
  { label, error, id, options, children, className = '', ...props },
  ref
) {
  const selectId = id ?? props.name;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={selectId} className="block text-sm font-medium text-slate-700 mb-1">
          {label}
        </label>
      )}
      <select
        id={selectId}
        ref={ref}
        className={`w-full rounded-lg border px-3 py-2 text-sm text-slate-900 bg-white
          focus:outline-none focus:ring-2 focus:ring-primary
          ${error ? 'border-red-500' : 'border-slate-300'}`}
        {...props}
      >
        {options
          ? options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))
          : children}
      </select>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
});

export default Select;
