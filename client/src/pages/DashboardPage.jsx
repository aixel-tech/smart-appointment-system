import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button } from '../components/Button.jsx';
import { DataState } from '../components/DataState.jsx';
import { listMyAppointments } from '../api/booking.js';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { formatPrice } from '../lib/format.js';
import { formatInBusinessTz } from '../lib/time.js';

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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

function buildMonthlySeries(appointments) {
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, index) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
    return {
      key: `${d.getFullYear()}-${d.getMonth()}`,
      label: MONTH_LABELS[d.getMonth()],
      count: 0,
      value: 0,
    };
  });
  const byKey = new Map(months.map((month) => [month.key, month]));

  appointments.forEach((appointment) => {
    const d = new Date(appointment.start);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const month = byKey.get(key);
    if (!month) return;
    month.count += 1;
    month.value += appointment.service?.price ?? 0;
  });

  return months;
}

function ActivityChart({ data }) {
  const max = Math.max(1, ...data.map((item) => item.count));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-950">Booking activity</h2>
          <p className="mt-1 text-sm text-slate-500">Appointments across the last six months.</p>
        </div>
        <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-primary">Live data</span>
      </div>

      <div className="mt-7 flex h-52 items-end gap-3 rounded-lg bg-slate-50 px-4 pb-4 pt-5">
        {data.map((item) => {
          const height = Math.max(14, Math.round((item.count / max) * 100));
          return (
            <div key={item.key} className="flex min-w-0 flex-1 flex-col items-center gap-3">
              <div className="flex h-36 w-full items-end">
                <div
                  className="group relative w-full rounded-t-lg bg-primary/85 transition duration-200 hover:bg-primary"
                  style={{ height: `${height}%` }}
                >
                  <div className="absolute -top-9 left-1/2 hidden -translate-x-1/2 rounded-md bg-slate-950 px-2 py-1 text-xs font-medium text-white shadow group-hover:block">
                    {item.count} visits
                  </div>
                </div>
              </div>
              <div className="text-center">
                <p className="text-xs font-semibold text-slate-700">{item.label}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">{formatPrice(item.value)}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StatusDonut({ upcomingCount, pastCount }) {
  const total = upcomingCount + pastCount;
  const upcomingPercent = total ? Math.round((upcomingCount / total) * 100) : 0;
  const pastPercent = total ? 100 - upcomingPercent : 0;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-950">Appointment mix</h2>
      <p className="mt-1 text-sm text-slate-500">Upcoming vs completed visits.</p>

      <div className="mt-6 flex items-center gap-6">
        <div
          className="grid h-32 w-32 shrink-0 place-items-center rounded-full"
          style={{
            background: total
              ? `conic-gradient(#0f766e 0 ${upcomingPercent}%, #c7d2fe ${upcomingPercent}% 100%)`
              : 'conic-gradient(#e2e8f0 0 100%)',
          }}
        >
          <div className="grid h-20 w-20 place-items-center rounded-full bg-white text-center shadow-inner">
            <span className="text-2xl font-semibold text-slate-950">{total}</span>
            <span className="-mt-2 text-[11px] font-medium text-slate-500">total</span>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-4">
          <div>
            <div className="flex justify-between text-sm">
              <span className="font-medium text-slate-700">Upcoming</span>
              <span className="font-semibold text-primary">{upcomingCount}</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-slate-100">
              <div className="h-2 rounded-full bg-primary" style={{ width: `${upcomingPercent}%` }} />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-sm">
              <span className="font-medium text-slate-700">Past</span>
              <span className="font-semibold text-indigo-500">{pastCount}</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-slate-100">
              <div className="h-2 rounded-full bg-indigo-200" style={{ width: `${pastPercent}%` }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ServiceBreakdown({ appointments }) {
  const breakdown = Object.values(
    appointments.reduce((acc, appointment) => {
      const name = appointment.service?.name || 'General service';
      acc[name] = acc[name] || { name, count: 0 };
      acc[name].count += 1;
      return acc;
    }, {})
  )
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);
  const max = Math.max(1, ...breakdown.map((item) => item.count));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-950">Top services</h2>
      <div className="mt-5 space-y-4">
        {(breakdown.length ? breakdown : [{ name: 'No services booked yet', count: 0 }]).map((item) => (
          <div key={item.name}>
            <div className="flex justify-between gap-4 text-sm">
              <span className="truncate font-medium text-slate-700">{item.name}</span>
              <span className="font-semibold text-slate-950">{item.count}</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-slate-100">
              <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.max(8, (item.count / max) * 100)}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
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
  const allAppointments = useMemo(() => [...upcoming, ...past], [past, upcoming]);
  const nextAppointment = upcoming[0];
  const firstName = user?.name?.split(' ')[0] || 'there';
  const monthlySeries = useMemo(() => buildMonthlySeries(allAppointments), [allAppointments]);
  const totalSpend = allAppointments.reduce((sum, appointment) => sum + (appointment.service?.price ?? 0), 0);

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

      <section className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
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
          label="Booked value"
          value={formatPrice(totalSpend)}
          helper="Value of visible appointments"
          icon="M4 6h16v12H4V6Zm2 2v8h12V8H6Zm6 1a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z"
        />
        <MetricCard
          label="Profile"
          value={user?.phone ? 'Complete' : 'Needs phone'}
          helper="Keep contact details current"
          dark
          icon="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm-9 9a9 9 0 0 1 18 0H3Z"
        />
      </section>

      <section className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(340px,0.8fr)]">
        <ActivityChart data={monthlySeries} />
        <StatusDonut upcomingCount={upcoming.length} pastCount={past.length} />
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
          <ServiceBreakdown appointments={allAppointments} />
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
