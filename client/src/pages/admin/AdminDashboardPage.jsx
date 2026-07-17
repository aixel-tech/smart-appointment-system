import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AdminIcon,
  AdminPageHeader,
  AdminPanel,
  AdminSearch,
  AdminStatCard,
  AdminStatusPill,
  InitialAvatar,
} from '../../components/admin/AdminUi.jsx';
import { DataState } from '../../components/DataState.jsx';
import { getStats, listAdminAppointments, listAdminProviders } from '../../api/catalog.js';
import { formatPrice } from '../../lib/format.js';
import { businessDateStr, businessDayBoundsUtc, formatInBusinessTz } from '../../lib/time.js';

function MiniSpark({ tone = 'primary' }) {
  const stroke = tone === 'red' ? '#dc2626' : '#0f766e';
  return (
    <svg viewBox="0 0 100 42" className="mt-3 h-10 w-full" aria-hidden="true">
      <path d="M4 34 C18 28 22 36 34 24 S54 8 64 18 76 38 96 6" fill="none" stroke={stroke} strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function ScheduleTimeline({ appointments }) {
  return (
    <AdminPanel className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-2xl font-semibold text-slate-950">Today&apos;s Schedule</h2>
        <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">⋮</button>
      </div>
      {appointments.length === 0 ? (
        <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">No confirmed visits scheduled today.</p>
      ) : (
        <div className="space-y-5">
          {appointments.slice(0, 4).map((a, index) => (
            <div key={a._id} className="grid grid-cols-[54px_1fr] gap-3">
              <p className="pt-1 text-sm text-slate-600">{formatInBusinessTz(a.start, 'HH:mm')}</p>
              <div className={`border-l-4 p-4 ${index % 3 === 0 ? 'border-primary bg-teal-50' : index % 3 === 1 ? 'border-slate-500 bg-slate-50' : 'border-orange-700 bg-orange-50'}`}>
                <p className="font-semibold text-slate-950">{a.service?.name}</p>
                <p className="mt-1 text-sm text-slate-700">{a.provider?.name} • Client: {a.customer?.name}</p>
              </div>
            </div>
          ))}
        </div>
      )}
      <Link to="/admin/appointments" className="mt-6 inline-flex font-semibold text-primary hover:text-primary-dark">
        View Full Calendar
      </Link>
    </AdminPanel>
  );
}

function RecentBookings({ appointments }) {
  return (
    <AdminPanel className="overflow-hidden">
      <div className="flex flex-col gap-4 border-b border-slate-300 p-6 md:flex-row md:items-center md:justify-between">
        <h2 className="text-2xl font-semibold text-slate-950">Recent Bookings</h2>
        <div className="flex gap-2">
          <AdminSearch value="" onChange={() => {}} placeholder="Filter bookings..." />
          <button type="button" className="h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Filter
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-100 text-xs uppercase tracking-[0.12em] text-slate-600">
            <tr>
              <th className="px-6 py-4 font-semibold">Client</th>
              <th className="px-6 py-4 font-semibold">Service</th>
              <th className="px-6 py-4 font-semibold">Date/Time</th>
              <th className="px-6 py-4 font-semibold">Amount</th>
              <th className="px-6 py-4 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-300 bg-white">
            {appointments.slice(0, 4).map((a, index) => (
              <tr key={a._id}>
                <td className="px-6 py-5">
                  <div className="flex items-center gap-3">
                    <InitialAvatar name={a.customer?.name} tone={index % 2 ? 'peach' : 'blue'} />
                    <div>
                      <p className="font-semibold text-slate-950">{a.customer?.name || 'Customer'}</p>
                      <p className="text-slate-600">ID: #{String(a._id).slice(-4)}</p>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-5 text-slate-950">{a.service?.name}</td>
                <td className="px-6 py-5 text-slate-700">{formatInBusinessTz(a.start, 'MMM d, yyyy hh:mm a')}</td>
                <td className="px-6 py-5 font-semibold text-slate-950">{formatPrice(a.priceAtBooking)}</td>
                <td className="px-6 py-5"><AdminStatusPill status={a.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between bg-slate-50 px-6 py-4 text-sm text-slate-600">
        <span>Showing {Math.min(appointments.length, 4)} recent bookings</span>
        <div className="flex gap-4 text-xl text-slate-500"><span>‹</span><span>›</span></div>
      </div>
    </AdminPanel>
  );
}

export function AdminDashboardPage() {
  const statsQuery = useQuery({ queryKey: ['admin', 'stats'], queryFn: getStats });
  const providersQuery = useQuery({ queryKey: ['admin', 'providers'], queryFn: listAdminProviders });
  const today = businessDayBoundsUtc(businessDateStr(new Date()));
  const scheduleQuery = useQuery({
    queryKey: ['admin', 'today-schedule'],
    queryFn: () => listAdminAppointments({ from: today.start, to: today.end, status: 'confirmed' }),
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  });
  const recentQuery = useQuery({
    queryKey: ['admin', 'recent-bookings'],
    queryFn: () => listAdminAppointments({ page: 1 }),
  });

  const stats = statsQuery.data;
  const schedule = scheduleQuery.data?.appointments ?? [];
  const recent = recentQuery.data?.appointments ?? [];
  const providers = providersQuery.data ?? [];
  const activeProviders = providers.filter((p) => p.isActive).length;

  return (
    <div>
      <AdminPageHeader
        title="Dashboard"
        subtitle="Welcome back, Administrator. Here's what's happening today."
        actions={
          <div className="flex items-center gap-3 text-right">
            <div>
              <p className="font-semibold text-slate-950">{formatInBusinessTz(new Date(), 'MMM d, yyyy')}</p>
              <p className="text-sm text-slate-600">System Status: Optimal</p>
            </div>
            <InitialAvatar name="Admin" image="https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=120&q=80" />
          </div>
        }
      />

      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <div><AdminStatCard label="Today's Appts" value={stats?.todayCount ?? '—'} delta="+12%" icon="calendar" /><MiniSpark /></div>
        <div><AdminStatCard label="Monthly Revenue" value={stats ? formatPrice(stats.monthRevenue) : '—'} delta="+4.2%" icon="money" /><MiniSpark /></div>
        <div><AdminStatCard label="Pending Payments" value={recent.filter((a) => a.status === 'pending_payment').length} delta="-2.1%" icon="money" /><MiniSpark tone="red" /></div>
        <div><AdminStatCard label="Active Providers" value={activeProviders || '—'} delta="Stable" icon="providers" /><MiniSpark /></div>
      </section>

      <section className="mt-8 grid gap-6 xl:grid-cols-[300px_minmax(0,1fr)]">
        <div className="space-y-6">
          <DataState query={scheduleQuery} isEmpty={false}>
            <ScheduleTimeline appointments={schedule} />
          </DataState>
          <AdminPanel className="p-6">
            <h2 className="text-2xl font-semibold text-slate-950">Provider Status</h2>
            <div className="mt-4 space-y-3 text-sm">
              {providers.slice(0, 3).map((p) => (
                <div key={p._id} className="flex items-center justify-between">
                  <span className="text-slate-700">{p.name}</span>
                  <AdminStatusPill status={p.isActive ? 'available' : 'inactive'} />
                </div>
              ))}
            </div>
          </AdminPanel>
        </div>
        <DataState query={recentQuery} isEmpty={recent.length === 0} emptyProps={{ icon: 'calendar', message: 'No recent bookings yet.' }}>
          <RecentBookings appointments={recent} />
        </DataState>
      </section>
    </div>
  );
}

export default AdminDashboardPage;
