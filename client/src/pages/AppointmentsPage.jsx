import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Button } from '../components/Button.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { DataState } from '../components/DataState.jsx';
import { RescheduleModal } from '../features/booking/RescheduleModal.jsx';
import { listMyAppointments, cancelAppointment } from '../api/booking.js';
import { parseApiError } from '../lib/apiError.js';
import { formatInBusinessTz } from '../lib/time.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const providerFallbacks = [
  'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=240&q=80',
  'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=240&q=80',
  'https://images.unsplash.com/photo-1519823551278-64ac92734fb1?auto=format&fit=crop&w=240&q=80',
];

function StatCard({ label, value, tone = 'light', icon }) {
  const dark = tone === 'dark';
  return (
    <div
      className={`flex items-center gap-5 rounded-xl border p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md ${
        dark ? 'border-primary bg-primary text-white' : 'border-slate-200 bg-white text-slate-950'
      }`}
    >
      <div className={`flex h-14 w-14 items-center justify-center rounded-lg ${dark ? 'bg-white/20' : 'bg-teal-50'} ${dark ? 'text-white' : 'text-primary'}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6">
          <path fill="currentColor" d={icon} />
        </svg>
      </div>
      <div>
        <p className={`text-xs font-semibold uppercase tracking-[0.16em] ${dark ? 'text-white/80' : 'text-slate-500'}`}>
          {label}
        </p>
        <p className="mt-1 text-2xl font-semibold tracking-normal">{value}</p>
      </div>
    </div>
  );
}

function AppointmentRow({ appointment, index, onCancel, onReschedule, showActions }) {
  const { service, provider, start, status } = appointment;
  const canChange = status === 'confirmed' && new Date(start).getTime() - Date.now() > DAY_MS;
  const image = provider?.photoUrl || providerFallbacks[index % providerFallbacks.length];

  return (
    <article className="group flex flex-col justify-between gap-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-teal-200 hover:shadow-md md:flex-row md:items-center">
      <div className="flex items-center gap-5">
        <div className="relative">
          <img src={image} alt="" className="h-16 w-16 rounded-full border-2 border-white object-cover shadow-sm" loading="lazy" />
          {status === 'confirmed' && <span className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-white bg-green-500" />}
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">{service?.name}</p>
          <h2 className="mt-1 text-xl font-semibold tracking-normal text-slate-950">{provider?.name}</h2>
          <div className="mt-2 flex items-center gap-2 text-sm text-slate-600">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
              <path fill="currentColor" d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1.5A2.5 2.5 0 0 1 22 6.5v12a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18.5v-12A2.5 2.5 0 0 1 4.5 4H6V3a1 1 0 0 1 1-1Zm13 8H4v8.5c0 .3.2.5.5.5h15c.3 0 .5-.2.5-.5V10Z" />
            </svg>
            <span>{formatInBusinessTz(start, 'EEEE, MMM d')} • {formatInBusinessTz(start, 'hh:mm a')}</span>
          </div>
        </div>
      </div>

      {showActions && status === 'confirmed' && (
        <div className="flex items-center gap-3 border-t border-slate-100 pt-4 md:border-t-0 md:pt-0">
          <Button
            className="min-w-36"
            onClick={() => onReschedule(appointment)}
            disabled={!canChange}
            title={canChange ? undefined : 'Changes close 24 h before your appointment.'}
          >
            Reschedule
          </Button>
          <Button
            variant="ghost"
            className="text-red-600 hover:bg-red-50 hover:text-red-700"
            onClick={() => onCancel(appointment)}
            disabled={!canChange}
            title={canChange ? undefined : 'Cancellations close 24 h before your appointment.'}
          >
            Cancel
          </Button>
        </div>
      )}
    </article>
  );
}

export function AppointmentsPage() {
  const qc = useQueryClient();
  const [scope, setScope] = useState('upcoming');
  const [cancelling, setCancelling] = useState(null);
  const [rescheduling, setRescheduling] = useState(null);

  const upcomingQuery = useQuery({
    queryKey: ['mine', 'upcoming'],
    queryFn: () => listMyAppointments('upcoming'),
  });
  const pastQuery = useQuery({
    queryKey: ['mine', 'past'],
    queryFn: () => listMyAppointments('past'),
  });

  const cancelMutation = useMutation({
    mutationFn: (id) => cancelAppointment(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['mine'] });
      qc.invalidateQueries({ queryKey: ['availability'] });
      toast.success('Appointment cancelled.');
      setCancelling(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err).message);
      setCancelling(null);
    },
  });

  const upcoming = upcomingQuery.data ?? [];
  const past = pastQuery.data ?? [];
  const activeQuery = scope === 'past' ? pastQuery : upcomingQuery;
  const appointments = scope === 'past' ? past : scope === 'cancelled' ? [] : upcoming;
  const nextAppointment = upcoming[0];

  const stats = useMemo(
    () => ({
      total: upcoming.length + past.length,
      upcoming: upcoming.length,
      next: nextAppointment ? formatInBusinessTz(nextAppointment.start, 'MMM d, yyyy') : 'None',
    }),
    [nextAppointment, past.length, upcoming.length]
  );

  return (
    <div className="mx-auto max-w-7xl">
      <section>
        <h1 className="text-3xl font-semibold tracking-normal text-slate-950">My Appointments</h1>
        <p className="mt-3 text-base text-slate-600">Manage your upcoming services and review your history.</p>
      </section>

      <section className="mt-10 grid gap-6 md:grid-cols-3">
        <StatCard
          label="Total Visits"
          value={stats.total}
          icon="M3 3h18v18H3V3Zm4 14h2V9H7v8Zm4 0h2V6h-2v11Zm4 0h2v-5h-2v5Z"
        />
        <StatCard
          label="Upcoming"
          value={stats.upcoming}
          icon="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 10.6V6h-2v7.4l5 3 1-1.7-4-2.1Z"
        />
        <StatCard
          label="Next Appointment"
          value={stats.next}
          tone="dark"
          icon="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1.5A2.5 2.5 0 0 1 22 6.5v12a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18.5v-12A2.5 2.5 0 0 1 4.5 4H6V3a1 1 0 0 1 1-1Zm13 8H4v8.5c0 .3.2.5.5.5h15c.3 0 .5-.2.5-.5V10Zm-5.3 2.3 1.4 1.4-4.4 4.4-2.8-2.8 1.4-1.4 1.4 1.4 3-3Z"
        />
      </section>

      <section className="mt-14">
        <div className="flex gap-8 overflow-x-auto border-b border-slate-300">
          {[
            ['upcoming', 'Upcoming'],
            ['past', 'Past'],
            ['cancelled', 'Cancelled'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setScope(key)}
              className={`border-b-2 px-0 py-4 text-base font-semibold transition ${
                scope === key ? 'border-primary text-primary' : 'border-transparent text-slate-700 hover:text-primary'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-6">
          <DataState
            query={activeQuery}
            isEmpty={appointments.length === 0}
            emptyProps={{
              icon: 'calendar',
              message:
                scope === 'upcoming'
                  ? 'No upcoming appointments.'
                  : scope === 'past'
                    ? 'No past appointments.'
                    : 'Cancelled appointments are not shown yet.',
              action:
                scope === 'upcoming' ? (
                  <Link to="/book">
                    <Button>Book one now</Button>
                  </Link>
                ) : undefined,
            }}
          >
            <div className="space-y-5">
              {appointments.map((appointment, index) => (
                <AppointmentRow
                  key={appointment._id}
                  appointment={appointment}
                  index={index}
                  showActions={scope === 'upcoming'}
                  onCancel={setCancelling}
                  onReschedule={setRescheduling}
                />
              ))}
            </div>
          </DataState>
        </div>
      </section>

      <section className="mt-14 grid gap-6 lg:grid-cols-[minmax(0,1fr)_390px]">
        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-9 shadow-sm">
          <div className="relative z-10 max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-normal text-primary">Book a new session today.</h2>
            <p className="mt-4 text-base leading-7 text-slate-700">
              Discover top-rated providers in your area. Use code{' '}
              <span className="font-semibold text-primary">SMART20</span> for 20% off your next booking.
            </p>
            <Link to="/book" className="mt-9 inline-block">
              <Button className="h-12 rounded-full bg-slate-950 px-10 hover:bg-slate-800">Explore Services</Button>
            </Link>
          </div>
          <div className="absolute right-16 top-1/2 hidden h-44 w-44 -translate-y-1/2 items-center justify-center rounded-full border-[18px] border-slate-200 text-7xl text-slate-200 lg:flex">
            ★
          </div>
        </div>

        <div className="rounded-xl bg-indigo-100 p-9 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full text-slate-600">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-12 w-12">
              <path fill="currentColor" d="M12 3a8 8 0 0 0-8 8v4a3 3 0 0 0 3 3h2v-7H6a6 6 0 0 1 12 0h-3v7h2a3 3 0 0 0 3-3v-4a8 8 0 0 0-8-8Zm-2 12h4v2h-4v-2Z" />
            </svg>
          </div>
          <h2 className="mt-5 text-xl font-semibold text-slate-950">Need help?</h2>
          <p className="mt-4 leading-6 text-slate-700">Our support team is available 24/7 for any questions.</p>
          <button type="button" className="mt-7 font-semibold text-slate-700 underline hover:text-primary">
            Contact Support
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(cancelling)}
        onCancel={() => setCancelling(null)}
        onConfirm={() => cancelMutation.mutate(cancelling._id)}
        loading={cancelMutation.isPending}
        danger
        title="Cancel appointment?"
        confirmLabel="Cancel booking"
        message="This frees your slot. You can book again any time."
      />

      <RescheduleModal
        appointment={rescheduling}
        open={Boolean(rescheduling)}
        onClose={() => setRescheduling(null)}
      />
    </div>
  );
}

export default AppointmentsPage;
