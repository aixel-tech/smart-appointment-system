import { Spinner } from './Spinner.jsx';
import { EmptyState } from './EmptyState.jsx';
import { Button } from './Button.jsx';
import { parseApiError } from '../lib/apiError.js';

// Standardises the three states every React Query screen must handle (FE §4):
// loading → spinner, error → message + retry, empty → EmptyState. When data is
// present it renders children. `isEmpty` lets callers define emptiness.
export function DataState({ query, isEmpty, emptyProps, children }) {
  if (query.isLoading) {
    return (
      <div className="flex justify-center py-12 text-primary">
        <Spinner className="h-7 w-7" />
      </div>
    );
  }

  if (query.isError) {
    const { message } = parseApiError(query.error);
    return (
      <div className="text-center py-12">
        <p className="text-red-600">{message}</p>
        <Button variant="secondary" className="mt-4" onClick={() => query.refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  if (isEmpty) return <EmptyState {...emptyProps} />;

  return children;
}

export default DataState;
