import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Button } from '../components/Button.jsx';
import { AppointmentCard } from '../components/AppointmentCard.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { DataState } from '../components/DataState.jsx';
import { RescheduleModal } from '../features/booking/RescheduleModal.jsx';
import { listMyAppointments, cancelAppointment } from '../api/booking.js';
import { parseApiError } from '../lib/apiError.js';

export function AppointmentsPage() {
  const qc = useQueryClient();
  const [scope, setScope] = useState('upcoming');
  const [cancelling, setCancelling] = useState(null);
  const [rescheduling, setRescheduling] = useState(null);

  const query = useQuery({
    queryKey: ['mine', scope],
    queryFn: () => listMyAppointments(scope),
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

  const appointments = query.data ?? [];

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-semibold text-slate-900 mb-4">My appointments</h1>

      <div className="flex gap-2 mb-4">
        {['upcoming', 'past'].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setScope(s)}
            className={`rounded-lg px-3 py-1.5 text-sm capitalize ${
              scope === s ? 'bg-primary text-white' : 'bg-white text-slate-600 border border-slate-300'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <DataState
        query={query}
        isEmpty={appointments.length === 0}
        emptyProps={{
          icon: '🗓️',
          message: scope === 'upcoming' ? 'No upcoming appointments.' : 'No past appointments.',
          action:
            scope === 'upcoming' ? (
              <a href="/book">
                <Button>Book one now</Button>
              </a>
            ) : undefined,
        }}
      >
        <div className="space-y-3">
          {appointments.map((a) => (
            <AppointmentCard
              key={a._id}
              appointment={a}
              onCancel={scope === 'upcoming' ? setCancelling : undefined}
              onReschedule={scope === 'upcoming' ? setRescheduling : undefined}
            />
          ))}
        </div>
      </DataState>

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
