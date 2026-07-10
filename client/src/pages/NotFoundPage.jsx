import { Link } from 'react-router-dom';
import { Button } from '../components/Button.jsx';

// Minimal 404 — styled pass (ErrorBoundary, favicon, etc.) comes in T-064.
export function NotFoundPage() {
  return (
    <div className="text-center py-20">
      <p className="text-5xl font-semibold text-primary">404</p>
      <h1 className="mt-4 text-xl font-medium text-slate-900">Page not found.</h1>
      <Link to="/" className="inline-block mt-6">
        <Button variant="secondary">Back to home</Button>
      </Link>
    </div>
  );
}

export default NotFoundPage;
