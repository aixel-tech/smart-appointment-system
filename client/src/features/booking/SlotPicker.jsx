import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DataState } from '../../components/DataState.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { getMergedAvailability } from '../../api/booking.js';
import { formatInBusinessTz, upcomingDates } from '../../lib/time.js';

// Date strip + slot chips for a service/provider (FE §5.2 step 3). Reused by the
// reschedule modal (T-060). Calls onSelect({ start, providerId, providerName }).
// When providerId is "any", chips show which provider each slot belongs to.
export function SlotPicker({ serviceId, providerId, providers, onSelect, selectedStart }) {
  const dates = upcomingDates(14);
  const [date, setDate] = useState(dates[0]);
  const anyMode = providerId === 'any';

  const query = useQuery({
    queryKey: ['availability', serviceId, providerId, date],
    queryFn: () => getMergedAvailability({ providerId, serviceId, date, providers }),
    enabled: Boolean(serviceId && providerId && date),
  });

  const slots = query.data ?? [];

  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-2">
        {dates.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDate(d)}
            className={`shrink-0 rounded-lg border px-3 py-2 text-sm ${
              d === date
                ? 'bg-primary text-white border-primary'
                : 'bg-white text-slate-600 border-slate-300 hover:border-primary'
            }`}
          >
            {formatInBusinessTz(`${d}T00:00:00Z`, 'EEE d MMM')}
          </button>
        ))}
      </div>

      <div className="mt-4">
        <DataState
          query={query}
          isEmpty={slots.length === 0}
          emptyProps={{ icon: '📅', message: 'No free slots — try another day.' }}
        >
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {slots.map((slot) => {
              const active = selectedStart === slot.start && !anyMode;
              return (
                <button
                  key={`${slot.providerId}-${slot.start}`}
                  type="button"
                  onClick={() => onSelect(slot)}
                  className={`rounded-lg border px-2 py-2 text-sm ${
                    active
                      ? 'bg-primary text-white border-primary'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-primary'
                  }`}
                >
                  <div>{formatInBusinessTz(slot.start, 'HH:mm')}</div>
                  {anyMode && <div className="text-xs opacity-70">{slot.providerName}</div>}
                </button>
              );
            })}
          </div>
        </DataState>
      </div>
    </div>
  );
}

export default SlotPicker;
