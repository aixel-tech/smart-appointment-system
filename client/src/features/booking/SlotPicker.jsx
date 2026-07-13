import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DataState } from '../../components/DataState.jsx';
import { getMergedAvailability } from '../../api/booking.js';
import { BUSINESS_TZ, formatInBusinessTz, upcomingDates } from '../../lib/time.js';

const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

function groupSlots(slots) {
  return slots.reduce(
    (acc, slot) => {
      const hour = Number(formatInBusinessTz(slot.start, 'H'));
      if (hour < 12) acc.morning.push(slot);
      else if (hour < 17) acc.afternoon.push(slot);
      else acc.evening.push(slot);
      return acc;
    },
    { morning: [], afternoon: [], evening: [] }
  );
}

function calendarCells(dates) {
  const first = new Date(`${dates[0]}T00:00:00Z`);
  const mondayIndex = (first.getUTCDay() + 6) % 7;
  const fillers = Array.from({ length: mondayIndex }, (_, index) => {
    const d = new Date(first);
    d.setUTCDate(d.getUTCDate() - (mondayIndex - index));
    return { date: d.toISOString().slice(0, 10), filler: true };
  });
  return [...fillers, ...dates.map((date) => ({ date, filler: false }))].slice(0, 35);
}

function SlotGroup({ title, tone, slots, selectedStart, anyMode, onSelect }) {
  if (slots.length === 0) return null;

  return (
    <section>
      <div className={`mb-4 flex items-center gap-2 text-sm font-semibold uppercase ${tone}`}>
        <span className="h-2 w-2 rounded-full bg-current" />
        {title}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        {slots.map((slot) => {
          const active = selectedStart === slot.start;
          return (
            <button
              key={`${slot.providerId}-${slot.start}`}
              type="button"
              onClick={() => onSelect(slot)}
              className={`min-h-[54px] rounded-lg border px-3 py-2 text-sm font-semibold transition duration-200 hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-primary ${
                active
                  ? 'border-primary bg-teal-100 text-primary shadow-sm'
                  : 'border-slate-300 bg-white text-slate-900 hover:border-primary'
              }`}
            >
              <div>{formatInBusinessTz(slot.start, 'hh:mm a')}</div>
              {anyMode && <div className="mt-1 truncate text-xs font-medium opacity-70">{slot.providerName}</div>}
            </button>
          );
        })}
      </div>
    </section>
  );
}

// Calendar + slot grid for a service/provider. Calls onSelect({ start, providerId, providerName }).
export function SlotPicker({ serviceId, providerId, providers, onSelect, selectedStart }) {
  const dates = upcomingDates(28);
  const [date, setDate] = useState(dates[0]);
  const anyMode = providerId === 'any';

  const query = useQuery({
    queryKey: ['availability', serviceId, providerId, date],
    queryFn: () => getMergedAvailability({ providerId, serviceId, date, providers }),
    enabled: Boolean(serviceId && providerId && date),
  });

  const slots = query.data ?? [];
  const grouped = groupSlots(slots);
  const cells = useMemo(() => calendarCells(dates), [dates]);
  const selectedProvider =
    providerId === 'any' ? 'any qualified provider' : providers.find((p) => p._id === providerId)?.name ?? 'your provider';

  return (
    <div className="mt-8">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-normal text-slate-950">Schedule your visit</h1>
        <p className="mt-2 text-sm text-slate-600">Choose a date and available time slot.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-950">{formatInBusinessTz(`${date}T00:00:00Z`, 'MMMM yyyy')}</h2>
            <div className="flex gap-2">
              <button type="button" className="rounded-lg p-1 text-slate-600 transition hover:bg-slate-100">
                &lt;
              </button>
              <button type="button" className="rounded-lg p-1 text-slate-600 transition hover:bg-slate-100">
                &gt;
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-y-2 text-center">
            {WEEKDAYS.map((day) => (
              <div key={day} className="pb-2 text-xs font-semibold text-slate-600">
                {day}
              </div>
            ))}
            {cells.map((cell) => {
              const active = cell.date === date;
              return (
                <button
                  key={cell.date}
                  type="button"
                  disabled={cell.filler}
                  onClick={() => setDate(cell.date)}
                  className={`mx-auto flex h-10 w-10 items-center justify-center rounded-lg text-sm transition duration-200 ${
                    active
                      ? 'bg-primary text-white shadow-lg shadow-teal-900/20 ring-4 ring-teal-100'
                      : cell.filler
                        ? 'cursor-default text-slate-300'
                        : 'text-slate-900 hover:bg-teal-50 hover:text-primary'
                  }`}
                >
                  {formatInBusinessTz(`${cell.date}T00:00:00Z`, 'd')}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-teal-200 bg-teal-50 p-7">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">Currently Selected</p>
          <h2 className="mt-4 text-2xl font-semibold tracking-normal text-teal-500">
            {formatInBusinessTz(`${date}T00:00:00Z`, 'EEEE, MMM d')}
          </h2>
          <p className="mt-5 text-sm leading-6 text-slate-700">
            Showing available slots for your appointment with {selectedProvider}.
          </p>
          <div className="mt-8 space-y-4 text-sm">
            <div className="flex items-center gap-3">
              <span className="h-3 w-3 rounded-full bg-primary" />
              <span>Available</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="h-3 w-3 rounded-full bg-slate-200" />
              <span>Unavailable / Booked</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-6 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-xl font-semibold text-slate-950">Select a Time Slot</h2>
          <div className="inline-flex items-center gap-2 self-start rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-primary sm:self-auto">
            <span className="h-2 w-2 rounded-full bg-primary" />
            All times in {BUSINESS_TZ} (Local)
          </div>
        </div>

        <div className="p-6">
          <DataState
            query={query}
            isEmpty={slots.length === 0}
            emptyProps={{ icon: 'calendar', message: 'No free slots - try another day.' }}
          >
            <div className="space-y-8">
              <SlotGroup
                title="Morning"
                tone="text-orange-700"
                slots={grouped.morning}
                selectedStart={selectedStart}
                anyMode={anyMode}
                onSelect={onSelect}
              />
              <SlotGroup
                title="Afternoon"
                tone="text-primary"
                slots={grouped.afternoon}
                selectedStart={selectedStart}
                anyMode={anyMode}
                onSelect={onSelect}
              />
              <SlotGroup
                title="Evening"
                tone="text-slate-800"
                slots={grouped.evening}
                selectedStart={selectedStart}
                anyMode={anyMode}
                onSelect={onSelect}
              />
            </div>
          </DataState>
        </div>
      </div>
    </div>
  );
}

export default SlotPicker;
