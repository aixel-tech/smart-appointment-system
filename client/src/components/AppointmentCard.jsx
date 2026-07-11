import { Card } from './Card.jsx';
import { Button } from './Button.jsx';
import { StatusBadge } from './StatusBadge.jsx';
import { formatPrice } from '../lib/format.js';
import { formatInBusinessTz } from '../lib/time.js';

const DAY_MS = 24 * 60 * 60 * 1000;

// Customer-facing booking card (FE §5.4). Cancel/reschedule are enabled only for
// a confirmed booking more than 24h away (server re-enforces — SEC §3.4).
export function AppointmentCard({ appointment, onCancel, onReschedule }) {
  const { service, provider, start, status, priceAtBooking } = appointment;
  const canChange = status === 'confirmed' && new Date(start).getTime() - Date.now() > DAY_MS;
  const showActions = Boolean(onCancel || onReschedule);

  return (
    <Card className="p-4">
      <div className="flex justify-between items-start">
        <div>
          <p className="font-medium text-slate-900">{service?.name}</p>
          <p className="text-sm text-slate-500">
            {provider?.name} · {formatInBusinessTz(start, 'EEE d MMM yyyy, HH:mm')}
          </p>
          <p className="text-sm text-slate-500">{formatPrice(priceAtBooking)}</p>
        </div>
        <StatusBadge status={status} />
      </div>

      {showActions && status === 'confirmed' && (
        <div className="mt-3 flex gap-2">
          <Button
            variant="secondary"
            onClick={() => onReschedule?.(appointment)}
            disabled={!canChange}
            title={canChange ? undefined : 'Changes close 24 h before your appointment.'}
          >
            Reschedule
          </Button>
          <Button
            variant="danger"
            onClick={() => onCancel?.(appointment)}
            disabled={!canChange}
            title={canChange ? undefined : 'Cancellations close 24 h before your appointment.'}
          >
            Cancel
          </Button>
        </div>
      )}
    </Card>
  );
}

export default AppointmentCard;
