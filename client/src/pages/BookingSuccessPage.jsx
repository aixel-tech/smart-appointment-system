import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../components/Button.jsx';
import { Spinner } from '../components/Spinner.jsx';
import { listMyAppointments } from '../api/booking.js';
import { formatPrice } from '../lib/format.js';
import { formatInBusinessTz } from '../lib/time.js';

const POLL_MS = 2000;
const TIMEOUT_MS = 30000;
const fallbackProviderPhoto =
  'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=500&q=80';

function InfoItem({ icon, label, value, subvalue }) {
  return (
    <div className="flex items-start gap-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-primary">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
          <path fill="currentColor" d={icon} />
        </svg>
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        <p className="mt-1 font-semibold leading-5 text-slate-950">{value}</p>
        {subvalue && <p className="mt-1 text-sm leading-5 text-slate-600">{subvalue}</p>}
      </div>
    </div>
  );
}

function LoadingState({ timedOut }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <div className="flex justify-center text-primary">
        <Spinner className="h-10 w-10" />
      </div>
      <h1 className="mt-6 text-2xl font-semibold text-slate-950">Confirming your booking</h1>
      <p className="mt-3 text-slate-600">
        {timedOut
          ? 'This is taking longer than expected. Check My appointments in a moment.'
          : 'This only takes a moment.'}
      </p>
      {timedOut && (
        <Link to="/appointments" className="mt-6 inline-block">
          <Button>View my appointments</Button>
        </Link>
      )}
    </div>
  );
}

export function BookingSuccessPage() {
  const [params] = useSearchParams();
  const appointmentId = params.get('appointmentId');
  const paymentMode = params.get('payment');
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

  if (!confirmed) return <LoadingState timedOut={timedOut} />;

  const providerPhoto = appt.provider?.photoUrl || fallbackProviderPhoto;
  const date = formatInBusinessTz(appt.start, 'EEEE, MMM d, yyyy');
  const time = `${formatInBusinessTz(appt.start, 'hh:mm a')} - ${formatInBusinessTz(appt.end, 'hh:mm a')}`;

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 text-center">
      <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-teal-100 text-primary shadow-sm">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-14 w-14">
          <path
            fill="currentColor"
            d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1.2 13.6-3.6-3.5 1.4-1.5 2.2 2.2 4.9-5 1.5 1.5-6.4 6.3Z"
          />
        </svg>
      </div>

      <h1 className="mt-7 text-4xl font-semibold tracking-normal text-slate-950">Appointment Confirmed!</h1>
      <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-slate-600">
        Your booking is all set. We&apos;ve sent a confirmation email with all the details to your inbox.
      </p>
      {paymentMode === 'placeholder' && (
        <p className="mx-auto mt-4 inline-flex rounded-full bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-700">
          Payment placeholder active - payment will be handled manually.
        </p>
      )}

      <section className="mt-12 rounded-xl border border-slate-200 bg-white p-8 text-left shadow-xl shadow-slate-200/70">
        <div className="grid gap-8 md:grid-cols-[1fr_240px]">
          <div className="space-y-8">
            <InfoItem
              label="Service"
              value={appt.service?.name}
              icon="M12 3c4.4 3.4 6.7 6.7 6.7 9.8A6.7 6.7 0 0 1 12 19.5a6.7 6.7 0 0 1-6.7-6.7C5.3 9.7 7.6 6.4 12 3Zm0 12.9c2.1-1.7 3.2-3.5 3.2-5.4 0-.4 0-.8-.1-1.2-2.1 1.1-3.4 2.8-3.8 5.1a6.9 6.9 0 0 0-2.5-3.8c-.1.4-.1.8-.1 1.2 0 1.7 1.1 3.1 3.3 4.1Z"
            />

            <div className="grid gap-7 sm:grid-cols-2">
              <InfoItem
                label="Provider"
                value={appt.provider?.name}
                subvalue={appt.provider?.title}
                icon="M16 11c1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3 1.3 3 3 3ZM8 11c1.7 0 3-1.3 3-3S9.7 5 8 5 5 6.3 5 8s1.3 3 3 3Zm0 2c-2.7 0-6 1.3-6 4v2h12v-2c0-2.7-3.3-4-6-4Z"
              />
              <InfoItem
                label="Date"
                value={date}
                icon="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1.5A2.5 2.5 0 0 1 22 6.5v12a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18.5v-12A2.5 2.5 0 0 1 4.5 4H6V3a1 1 0 0 1 1-1Zm13 8H4v8.5c0 .3.2.5.5.5h15c.3 0 .5-.2.5-.5V10Z"
              />
              <InfoItem
                label="Time"
                value={time}
                icon="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 10.6V6h-2v7.4l5 3 1-1.7-4-2.1Z"
              />
              <InfoItem
                label="Location"
                value="Smart Appointments Clinic"
                subvalue="Location details will be shared by the provider."
                icon="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5Z"
              />
            </div>
          </div>

          <div>
            <img
              src={providerPhoto}
              alt=""
              className="h-44 w-full rounded-xl object-cover shadow-md"
              loading="lazy"
            />
            <button
              type="button"
              className="mt-5 flex h-14 w-full items-center justify-center gap-3 rounded-lg border border-primary bg-white text-base font-medium text-primary transition hover:bg-teal-50"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6">
                <path fill="currentColor" d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1.5A2.5 2.5 0 0 1 22 6.5v12a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18.5v-12A2.5 2.5 0 0 1 4.5 4H6V3a1 1 0 0 1 1-1Zm13 8H4v8.5c0 .3.2.5.5.5h15c.3 0 .5-.2.5-.5V10Zm-5 4h-2v2h-2v-2H9v-2h2v-2h2v2h2v2Z" />
              </svg>
              Add to Calendar
            </button>
          </div>
        </div>

        <div className="mt-9 border-t border-slate-200 pt-9">
          <div className="relative h-36 overflow-hidden rounded-lg bg-teal-100">
            <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(15,118,110,0.16)_25%,transparent_25%),linear-gradient(225deg,rgba(15,118,110,0.14)_25%,transparent_25%),linear-gradient(45deg,rgba(15,118,110,0.12)_25%,transparent_25%),linear-gradient(315deg,rgba(15,118,110,0.10)_25%,#d8eef0_25%)] bg-[length:80px_80px] bg-[position:0_0,0_40px,40px_-40px,-40px_0px]" />
            <div className="absolute inset-0 flex items-center justify-center">
              <button type="button" className="rounded-full bg-white/90 px-6 py-3 font-medium text-primary shadow-sm backdrop-blur">
                Get Directions
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
        <Link to="/appointments">
          <Button className="h-12 px-8">
            View My Appointments
            <span aria-hidden="true">-&gt;</span>
          </Button>
        </Link>
        <Link to="/book" className="inline-flex h-12 items-center px-6 text-base font-medium text-slate-600 hover:text-primary">
          + Book Another
        </Link>
      </div>

      <p className="mt-8 text-sm text-slate-600">
        Need to reschedule? You can manage your appointment from the{' '}
        <Link to="/appointments" className="font-semibold text-primary hover:underline">
          User Dashboard
        </Link>
        .
      </p>
    </div>
  );
}

export default BookingSuccessPage;
