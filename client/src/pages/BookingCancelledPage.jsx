import { Link } from 'react-router-dom';
import { Card } from '../components/Card.jsx';
import { Button } from '../components/Button.jsx';

// Reached when the customer abandons Stripe Checkout. The slot is still held by
// the 15-min pending hold (BR-3) until it expires.
export function BookingCancelledPage() {
  return (
    <div className="max-w-md mx-auto mt-8">
      <Card className="p-8 text-center">
        <div className="text-5xl">🕓</div>
        <h1 className="mt-4 text-xl font-semibold text-slate-900">Payment not completed</h1>
        <p className="mt-2 text-sm text-slate-500">
          Your slot is held for 15 minutes. You can try again or choose another time.
        </p>
        <Link to="/book" className="inline-block mt-6">
          <Button>Choose a slot</Button>
        </Link>
      </Card>
    </div>
  );
}

export default BookingCancelledPage;
