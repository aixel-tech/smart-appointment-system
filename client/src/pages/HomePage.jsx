import { Link } from 'react-router-dom';
import { Button } from '../components/Button.jsx';

// Placeholder landing — the full hero + ServiceCard grid arrives in T-043.
export function HomePage() {
  return (
    <div className="text-center py-16">
      <h1 className="text-4xl font-semibold text-slate-900">Book appointments online</h1>
      <p className="mt-3 text-slate-600 max-w-xl mx-auto">
        See real-time availability, pick a slot, and pay securely — no phone calls.
      </p>
      <Link to="/book" className="inline-block mt-8">
        <Button variant="primary" className="px-6 py-3 text-base">
          Book an appointment
        </Button>
      </Link>
    </div>
  );
}

export default HomePage;
