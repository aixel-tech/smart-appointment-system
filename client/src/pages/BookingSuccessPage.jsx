import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { Card } from '../components/Card.jsx';
import { Button } from '../components/Button.jsx';
import { Spinner } from '../components/Spinner.jsx';
import { listMyAppointments } from '../api/booking.js';
import { formatPrice } from '../lib/format.js';
import { formatInBusinessTz } from '../lib/time.js';

const POLL_MS = 2000;
const TIMEOUT_MS = 30000;

// Presentational only (SEC §5): payment is confirmed by the webhook, never by
// visiting this URL. We poll /appointments/mine until the booking flips to
// confirmed, then celebrate. Until then, a calm "confirming…" state.
export function BookingSuccessPage() {
  const [params] = useSearchParams();
  const appointmentId = params.get('appointmentId');
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setTimedOut(true), TIMEOUT_MS);
    return () => clearTimeout(t);
  }, []);

  const query = useQuery({
    queryKey: ['mine', 'upcoming'],
    queryFn: () => listMyAppointments('upcoming'),
    refetchInterval: (q) => {
      const appt = q.state.data?.find((a) => a._id === appointmentId);
      return appt?.status === 'confirmed' ? false : POLL_MS;
    },
  });

  const appt = query.data?.find((a) => a._id === appointmentId);
  const confirmed = appt?.status === 'confirmed';

  return (
    <div className="max-w-md mx-auto mt-8">
      <Card className="p-8 text-center">
        {confirmed ? (
          <>
            <div className="text-5xl">✅</div>
            <h1 className="mt-4 text-xl font-semibold text-slate-900">Booking confirmed</h1>
            <dl className="mt-6 space-y-2 text-sm text-left">
              <Row label="Service" value={appt.service?.name} />
              <Row label="Provider" value={appt.provider?.name} />
              <Row label="When" value={formatInBusinessTz(appt.start, 'EEE d MMM yyyy, HH:mm')} />
              <Row label="Paid" value={formatPrice(appt.priceAtBooking)} />
            </dl>
            <Link to="/appointments" className="inline-block mt-6">
              <Button>View my appointments</Button>
            </Link>
          </>
        ) : (
          <>
            <div className="flex justify-center text-primary">
              <Spinner className="h-8 w-8" />
            </div>
            <h1 className="mt-4 text-lg font-medium text-slate-900">Confirming your payment…</h1>
            <p className="mt-2 text-sm text-slate-500">
              {timedOut
                ? 'Payment is processing — you’ll receive an email confirmation shortly.'
                : 'This only takes a moment.'}
            </p>
          </>
        )}
      </Card>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-slate-900 font-medium">{value}</dd>
    </div>
  );
}

export default BookingSuccessPage;
