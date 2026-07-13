import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button } from '../components/Button.jsx';
import { DataState } from '../components/DataState.jsx';
import { listMyAppointments } from '../api/booking.js';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { formatInBusinessTz } from '../lib/time.js';

function MetricCard({ label, value, helper, icon, dark = false }) {
  return (
    <div
      className={`rounded-xl border p-5 shadow-sm ${
        dark ? 'border-primary bg-primary text-white' : 'border-slate-200 bg-white text-slate-950'
      }`}
    >
      <div className="flex items-center gap-4">
        <div className={`flex h-11 w-11 items-center justify-center rounded-lg ${dark ? 'bg-white/15' : 'bg-teal-50'} ${dark ? 'text-white' : 'text-primary'}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
            <path fill="currentColor" d={icon} />
          </svg>
        </div>
        <div>
          <p className={`text-xs font-semibold uppercase tracking-[0.16em] ${dark ? 'text-white/75' : 'text-slate-500'}`}>
            {label}
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-normal">{value}</p>
        </div>
      </div>
      {helper && <p className={`mt-4 text-sm ${dark ? 'text-white/75' : 'text-slate-500'}`}>{helper}</p>}
    </div>
  );
}

function AppointmentPreview({ appointment }) {
  return (
    <article className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{appointment.service?.name}</p>
        <h3 className="mt-1 text-lg font-semibold text-slate-950">{appointment.provider?.name}</h3>
        <p className="mt-2 text-sm text-slate-600">
          {formatInBusinessTz(appointment.start, 'EEEE, MMM d')} at {formatInBusinessTz(appointment.start, 'hh:mm a')}
        </p>
      </div>
      <span className="inline-flex w-fit rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold uppercase text-primary">
        {appointment.status}
      </span>
    </article>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const upcomingQuery = useQuery({
    queryKey: ['mine', 'upcoming'],
    queryFn: () => listMyAppointments('upcoming'),
  });
  const pastQuery = useQuery({
    queryKey: ['mine', 'past'],
    queryFn: () => listMyAppointments('past'),
  });

  const upcoming = upcomingQuery.data ?? [];
  const past = pastQuery.data ?? [];
  const nextAppointment = upcoming[0];
  const firstName = user?.name?.split(' ')[0] || 'there';

  return (
    <div className="mx-auto max-w-7xl">
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">Dashboard</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-normal text-slate-950">Welcome back, {firstName}</h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">
            Review your next booking, manage upcoming appointments, and book services from one place.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link to="/book">
              <Button>Book a service</Button>
            </Link>
            <Link to="/appointments">
              <Button variant="secondary">View appointments</Button>
            </Link>
          </div>
        </div>

        <div className="rounded-xl border border-teal-200 bg-teal-50 p-6">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Next appointment</p>
          {nextAppointment ? (
            <>
              <h2 className="mt-3 text-xl font-semibold text-slate-950">{nextAppointment.service?.name}</h2>
              <p className="mt-2 text-sm text-slate-700">{nextAppointment.provider?.name}</p>
              <p className="mt-5 text-lg font-semibold text-primary">
                {formatInBusinessTz(nextAppointment.start, 'MMM d, yyyy')}
              </p>
              <p className="mt-1 text-sm text-slate-600">{formatInBusinessTz(nextAppointment.start, 'hh:mm a')}</p>
            </>
          ) : (
            <>
              <h2 className="mt-3 text-xl font-semibold text-slate-950">No upcoming booking</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">Choose a service to reserve your next visit.</p>
            </>
          )}
        </div>
      </section>

      <section className="mt-6 grid gap-5 md:grid-cols-3">
        <MetricCard
          label="Upcoming"
          value={upcoming.length}
          helper="Confirmed future bookings"
          icon="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 10.6V6h-2v7.4l5 3 1-1.7-4-2.1Z"
        />
        <MetricCard
          label="Total visits"
          value={upcoming.length + past.length}
          helper="All visible bookings"
          icon="M3 3h18v18H3V3Zm4 14h2V9H7v8Zm4 0h2V6h-2v11Zm4 0h2v-5h-2v5Z"
        />
        <MetricCard
          label="Profile"
          value={user?.phone ? 'Complete' : 'Needs phone'}
          helper="Keep contact details current"
          dark
          icon="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm-9 9a9 9 0 0 1 18 0H3Z"
        />
      </section>

      <section className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div>
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="text-xl font-semibold text-slate-950">Upcoming appointments</h2>
            <Link to="/appointments" className="text-sm font-semibold text-primary hover:text-primary-dark">
              Manage all
            </Link>
          </div>
          <DataState
            query={upcomingQuery}
            isEmpty={upcoming.length === 0}
            emptyProps={{
              icon: 'calendar',
              message: 'You do not have any upcoming appointments yet.',
              action: (
                <Link to="/book">
                  <Button>Book now</Button>
                </Link>
              ),
            }}
          >
            <div className="space-y-4">
              {upcoming.slice(0, 3).map((appointment) => (
                <AppointmentPreview key={appointment._id} appointment={appointment} />
              ))}
            </div>
          </DataState>
        </div>

        <aside className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-950">Quick actions</h2>
            <div className="mt-4 grid gap-3">
              <Link to="/book">
                <Button className="w-full justify-center">Book Services</Button>
              </Link>
              <Link to="/profile">
                <Button variant="secondary" className="w-full justify-center">Update Settings</Button>
              </Link>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-950">Need help?</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Contact support if you need help changing a booking or account detail.
            </p>
            <button type="button" className="mt-4 text-sm font-semibold text-primary hover:text-primary-dark">
              Contact Support
            </button>
          </div>
        </aside>
      </section>
    </div>
  );
}

export default DashboardPage;
