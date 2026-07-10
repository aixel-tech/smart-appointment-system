// Booking-status → color map (FE §2). Also used as a generic active/inactive pill.
const STATUS_STYLES = {
  confirmed: 'bg-green-100 text-green-700',
  pending_payment: 'bg-amber-100 text-amber-700',
  completed: 'bg-slate-100 text-slate-600',
  cancelled: 'bg-red-100 text-red-700',
  no_show: 'bg-orange-100 text-orange-700',
  expired: 'bg-slate-100 text-slate-400',
  active: 'bg-green-100 text-green-700',
  inactive: 'bg-slate-100 text-slate-500',
};

const LABELS = {
  pending_payment: 'pending payment',
  no_show: 'no-show',
};

export function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] ?? 'bg-slate-100 text-slate-600';
  const label = LABELS[status] ?? status;
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${style}`}
    >
      {label}
    </span>
  );
}

export default StatusBadge;
