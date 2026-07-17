import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Modal } from '../../components/Modal.jsx';
import { SlotPicker } from './SlotPicker.jsx';
import { rescheduleAppointment } from '../../api/booking.js';
import { parseApiError } from '../../lib/apiError.js';

// Reschedule modal (FE §5.4) — reuses the booking slot picker with the service &
// provider fixed to the existing appointment.
export function RescheduleModal({ appointment, open, onClose }) {
  const qc = useQueryClient();

  const mutation = useMutation({
    mutationFn: (start) => rescheduleAppointment(appointment._id, start),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['mine'] });
      qc.invalidateQueries({ queryKey: ['availability'] });
      toast.success('Appointment rescheduled.');
      onClose();
    },
    onError: (err) => toast.error(parseApiError(err).message),
  });

  if (!appointment) return null;

  return (
    <Modal open={open} onClose={onClose} title={`Reschedule — ${appointment.service?.name}`} size="xl">
      <SlotPicker
        serviceId={appointment.service?._id}
        providerId={appointment.provider?._id}
        providers={appointment.provider ? [appointment.provider] : []}
        onSelect={(slot) => mutation.mutate(slot.start)}
      />
    </Modal>
  );
}

export default RescheduleModal;
