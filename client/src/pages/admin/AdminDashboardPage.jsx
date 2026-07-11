import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Card } from '../../components/Card.jsx';
import { StatCard } from '../../components/StatCard.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { DataState } from '../../components/DataState.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { getStats, listAdminAppointments } from '../../api/catalog.js';
import { formatPrice, paisaToRupees } from '../../lib/format.js';
import { businessDateStr, businessDayBoundsUtc, formatInBusinessTz } from '../../lib/time.js';

export function AdminDashboardPage() {
  const statsQuery = useQuery({ queryKey: ['admin', 'stats'], queryFn: getStats });

  const today = businessDayBoundsUtc(businessDateStr(new Date()));
  const scheduleQuery = useQuery({
    queryKey: ['admin', 'today-schedule'],
    queryFn: () =>
      listAdminAppointments({ from: today.start, to: today.end, status: 'confirmed' }),
    refetchInterval: 5000, // PRD success criterion 2 — updates ≤5s without manual refresh
    refetchOnWindowFocus: true,
  });

  const stats = statsQuery.data;
  const chartData = (stats?.last30Days ?? []).map((d) => ({
    date: formatInBusinessTz(`${d.date}T00:00:00Z`, 'd MMM'),
    bookings: d.bookings,
    revenue: paisaToRupees(d.revenue),
  }));
  const schedule = scheduleQuery.data?.appointments ?? [];

  return (
    <div>
      <h1 className="text-2xl font-semibold text-slate-900 mb-6">Dashboard</h1>

      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <StatCard label="Today's appointments" value={stats?.todayCount ?? '—'} />
        <StatCard label="This week's bookings" value={stats?.weekCount ?? '—'} />
        <StatCard label="Revenue this month" value={stats ? formatPrice(stats.monthRevenue) : '—'} />
      </div>

      <Card className="p-5 mb-6">
        <h2 className="text-lg font-medium text-slate-900 mb-4">Bookings — last 30 days</h2>
        <div style={{ width: '100%', height: 280 }}>
          <ResponsiveContainer>
            <ComposedChart data={chartData} margin={{ left: -10, right: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} interval={4} />
              <YAxis yAxisId="left" tick={{ fontSize: 11 }} allowDecimals={false} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar yAxisId="left" dataKey="bookings" fill="#0F766E" radius={[3, 3, 0, 0]} />
              <Line yAxisId="right" dataKey="revenue" stroke="#f59e0b" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-lg font-medium text-slate-900 mb-4">Today&apos;s schedule</h2>
        <DataState
          query={scheduleQuery}
          isEmpty={schedule.length === 0}
          emptyProps={{ icon: '☕', message: 'No appointments scheduled for today.' }}
        >
          <div className="divide-y divide-slate-100">
            {schedule.map((a) => (
              <div key={a._id} className="py-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {formatInBusinessTz(a.start, 'HH:mm')} · {a.service?.name}
                  </p>
                  <p className="text-sm text-slate-500">
                    {a.customer?.name} · {a.provider?.name}
                  </p>
                </div>
                <StatusBadge status={a.status} />
              </div>
            ))}
          </div>
        </DataState>
      </Card>
    </div>
  );
}

export default AdminDashboardPage;
