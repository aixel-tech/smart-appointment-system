import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Button } from '../../components/Button.jsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { DataState } from '../../components/DataState.jsx';
import {
  AdminIcon,
  AdminPageHeader,
  AdminPanel,
  AdminSearch,
  AdminSelect,
  AdminStatusPill,
  InitialAvatar,
} from '../../components/admin/AdminUi.jsx';
import {
  listAdminProviders,
  listAdminAppointments,
  adminCancelAppointment,
  adminSetAppointmentStatus,
  listAdminServices,
} from '../../api/catalog.js';
import { parseApiError } from '../../lib/apiError.js';
import { formatPrice } from '../../lib/format.js';
import { formatInBusinessTz, businessDayBoundsUtc, upcomingDates } from '../../lib/time.js';

const STATUSES = ['pending_payment', 'confirmed', 'cancelled', 'completed', 'no_show', 'expired'];

export function AdminAppointmentsPage() {
  const qc = useQueryClient();
  const dates = upcomingDates(1);
  const [fromDate, setFromDate] = useState(dates[0]);
  const [toDate, setToDate] = useState(upcomingDates(8).at(-1));
  const [providerId, setProviderId] = useState('');
  const [status, setStatus] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [cancelling, setCancelling] = useState(null);

  const providersQuery = useQuery({ queryKey: ['admin', 'providers'], queryFn: listAdminProviders });
  const servicesQuery = useQuery({ queryKey: ['admin', 'services'], queryFn: listAdminServices });

  const params = {
    from: businessDayBoundsUtc(fromDate).start,
    to: businessDayBoundsUtc(toDate).end,
    page,
    ...(providerId ? { providerId } : {}),
    ...(status ? { status } : {}),
  };
  const query = useQuery({
    queryKey: ['admin', 'appointments', params],
    queryFn: () => listAdminAppointments(params),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'appointments'] });
    qc.invalidateQueries({ queryKey: ['admin', 'stats'] });
  };

  const cancelMutation = useMutation({
    mutationFn: (id) => adminCancelAppointment(id),
    onSuccess: () => {
      invalidate();
      toast.success('Booking cancelled — the customer has been emailed.');
      setCancelling(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err).message);
      setCancelling(null);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, next }) => adminSetAppointmentStatus(id, next),
    onSuccess: () => {
      invalidate();
      toast.success('Booking updated.');
    },
    onError: (err) => toast.error(parseApiError(err).message),
  });

  const providers = providersQuery.data ?? [];
  const services = servicesQuery.data ?? [];
  const data = query.data ?? { appointments: [], total: 0, page: 1, pages: 1 };
  const filteredAppointments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.appointments.filter((a) => {
      const matchesSearch =
        !q ||
        [a.customer?.name, a.customer?.email, a.provider?.name, a.service?.name]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q));
      const matchesService = !serviceId || String(a.service?._id) === serviceId;
      return matchesSearch && matchesService;
    });
  }, [data.appointments, search, serviceId]);
  const isPast = (a) => new Date(a.start).getTime() < Date.now();
  const clearAll = () => {
    setProviderId('');
    setStatus('');
    setServiceId('');
    setSearch('');
    setPage(1);
  };

  return (
    <div>
      <AdminPageHeader
        title="Appointments"
        subtitle="Manage and track all scheduled client visits"
        actions={
          <>
            <Button variant="secondary" className="h-11 gap-2" onClick={() => toast('Export will be wired when reporting is available.')}>
              <AdminIcon name="export" />
              Export
            </Button>
            <Button className="h-11 gap-2" onClick={() => toast('Use the customer booking flow for now.')}>
              <AdminIcon name="plus" />
              Add New
            </Button>
          </>
        }
      />

      <AdminPanel className="mb-7 p-6">
        <div className="grid gap-5 xl:grid-cols-[minmax(280px,1fr)_255px_190px_170px]">
          <AdminSearch value={search} onChange={setSearch} placeholder="Search customer, provider or service..." />
          <label>
            <span className="mb-1 block text-sm font-medium text-slate-700">Date Range</span>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(1); }} className="h-11 rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm" />
              <input type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(1); }} className="h-11 rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm" />
            </div>
          </label>
          <AdminSelect label="Provider" value={providerId} onChange={(v) => { setProviderId(v); setPage(1); }}>
            <option value="">All Providers</option>
            {providers.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
          </AdminSelect>
          <AdminSelect label="Status" value={status} onChange={(v) => { setStatus(v); setPage(1); }}>
            <option value="">All Statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </AdminSelect>
        </div>
        <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end">
          <AdminSelect label="Service" value={serviceId} onChange={setServiceId} className="sm:w-56">
            <option value="">All Services</option>
            {services.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </AdminSelect>
          <button type="button" onClick={clearAll} className="h-11 px-4 text-sm font-semibold text-primary hover:text-primary-dark">
            Clear All
          </button>
        </div>
      </AdminPanel>

      <DataState query={query} isEmpty={filteredAppointments.length === 0} emptyProps={{ icon: 'calendar', message: 'No bookings match these filters.' }}>
        <AdminPanel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left">
              <thead className="bg-slate-100 text-xs uppercase tracking-[0.14em] text-slate-700">
                <tr>
                  <th className="px-6 py-5 font-semibold">Customer Name</th>
                  <th className="px-6 py-5 font-semibold">Service</th>
                  <th className="px-6 py-5 font-semibold">Provider</th>
                  <th className="px-6 py-5 font-semibold">Date & Time</th>
                  <th className="px-6 py-5 font-semibold">Status</th>
                  <th className="px-6 py-5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300 bg-white">
                {filteredAppointments.map((a, index) => (
                  <tr key={a._id}>
                    <td className="px-6 py-8">
                      <div className="flex items-center gap-4">
                        <InitialAvatar name={a.customer?.name} tone={index % 2 ? 'peach' : 'blue'} />
                        <div>
                          <p className="font-semibold text-slate-950">{a.customer?.name || 'Customer'}</p>
                          <p className="text-sm text-slate-600">{a.customer?.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-8 text-slate-950">{a.service?.name}<p className="mt-1 text-sm text-slate-500">{formatPrice(a.priceAtBooking)}</p></td>
                    <td className="px-6 py-8">
                      <div className="flex items-center gap-3">
                        <InitialAvatar name={a.provider?.name} image={a.provider?.photoUrl} />
                        <span className="text-slate-950">{a.provider?.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-8 leading-6 text-slate-800">{formatInBusinessTz(a.start, 'MMM d, yyyy')}<br />{formatInBusinessTz(a.start, 'hh:mm a')} - {formatInBusinessTz(a.end, 'hh:mm a')}</td>
                    <td className="px-6 py-8"><AdminStatusPill status={a.status} /></td>
                    <td className="px-6 py-8 text-right">
                      <div className="flex justify-end gap-2">
                        {a.status === 'confirmed' && !isPast(a) && (
                          <Button variant="danger" onClick={() => setCancelling(a)}>Cancel</Button>
                        )}
                        {a.status === 'confirmed' && isPast(a) && (
                          <>
                            <Button variant="secondary" onClick={() => statusMutation.mutate({ id: a._id, next: 'completed' })}>Complete</Button>
                            <Button variant="ghost" onClick={() => statusMutation.mutate({ id: a._id, next: 'no_show' })}>No-show</Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AdminPanel>
      </DataState>

      <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
        <span>{data.total} booking(s)</span>
        <div className="flex items-center gap-2">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
          <span>Page {data.page} / {data.pages}</span>
          <Button variant="secondary" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(cancelling)}
        onCancel={() => setCancelling(null)}
        onConfirm={() => cancelMutation.mutate(cancelling._id)}
        loading={cancelMutation.isPending}
        danger
        title="Cancel this booking?"
        confirmLabel="Cancel booking"
        message="The customer will be emailed. This cannot be undone."
      />
    </div>
  );
}

export default AdminAppointmentsPage;
