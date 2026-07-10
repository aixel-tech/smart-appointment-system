import { Link } from 'react-router-dom';
import { Button } from '../components/Button.jsx';

export function ForbiddenPage() {
  return (
    <div className="text-center py-20">
      <p className="text-5xl font-semibold text-primary">403</p>
      <h1 className="mt-4 text-xl font-medium text-slate-900">You don't have access to this page.</h1>
      <Link to="/" className="inline-block mt-6">
        <Button variant="secondary">Back to home</Button>
      </Link>
    </div>
  );
}

export default ForbiddenPage;
