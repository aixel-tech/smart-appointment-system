import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Card } from '../../components/Card.jsx';
import { Button } from '../../components/Button.jsx';
import { Select } from '../../components/Select.jsx';
import { FormField } from '../../components/FormField.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { DataState } from '../../components/DataState.jsx';
import {
  listAdminProviders,
  listAdminAppointments,
  adminCancelAppointment,
  adminSetAppointmentStatus,
} from '../../api/catalog.js';
import { parseApiError } from '../../lib/apiError.js';
import { formatPrice } from '../../lib/format.js';
import { formatInBusinessTz, businessDateStr, businessDayBoundsUtc, upcomingDates } from '../../lib/time.js';

const STATUSES = ['pending_payment', 'confirmed', 'cancelled', 'completed', 'no_show', 'expired'];

export function AdminAppointmentsPage() {
  const qc = useQueryClient();
  const dates = upcomingDates(1);
  const [fromDate, setFromDate] = useState(dates[0]);
  const [toDate, setToDate] = useState(upcomingDates(8).at(-1));
  const [providerId, setProviderId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [cancelling, setCancelling] = useState(null);

  const providersQuery = useQuery({ queryKey: ['admin', 'providers'], queryFn: listAdminProviders });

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
  const data = query.data ?? { appointments: [], total: 0, page: 1, pages: 1 };
  const isPast = (a) => new Date(a.start).getTime() < Date.now();

  return (
    <div>
      <h1 className="text-2xl font-semibold text-slate-900 mb-6">Appointments</h1>

      <Card className="p-4 mb-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <FormField label="From" type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(1); }} />
          <FormField label="To" type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(1); }} />
          <Select label="Provider" value={providerId} onChange={(e) => { setProviderId(e.target.value); setPage(1); }}>
            <option value="">All providers</option>
            {providers.map((p) => (
              <option key={p._id} value={p._id}>{p.name}</option>
            ))}
          </Select>
          <Select label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s.replace('_', ' ')}</option>
            ))}
          </Select>
        </div>
      </Card>

      <DataState
        query={query}
        isEmpty={data.appointments.length === 0}
        emptyProps={{ icon: '🔍', message: 'No bookings match these filters.' }}
      >
        <Card className="divide-y divide-slate-100">
          {data.appointments.map((a) => (
            <div key={a._id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-900">
                  {formatInBusinessTz(a.start, 'EEE d MMM, HH:mm')} · {a.service?.name}
                </p>
                <p className="text-sm text-slate-500">
                  {a.customer?.name} ({a.customer?.email}) · {a.provider?.name} · {formatPrice(a.priceAtBooking)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={a.status} />
                {a.status === 'confirmed' && !isPast(a) && (
                  <Button variant="danger" onClick={() => setCancelling(a)}>Cancel</Button>
                )}
                {a.status === 'confirmed' && isPast(a) && (
                  <>
                    <Button variant="secondary" onClick={() => statusMutation.mutate({ id: a._id, next: 'completed' })}>
                      Completed
                    </Button>
                    <Button variant="ghost" onClick={() => statusMutation.mutate({ id: a._id, next: 'no_show' })}>
                      No-show
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </Card>
      </DataState>

      <div className="flex items-center justify-between mt-4 text-sm text-slate-600">
        <span>{data.total} booking(s)</span>
        <div className="flex items-center gap-2">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <span>
            Page {data.page} / {data.pages}
          </span>
          <Button variant="secondary" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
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
