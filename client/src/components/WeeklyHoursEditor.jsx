import { WEEKDAYS } from '../lib/format.js';

// 30-min step time options (BR-1 granularity): 00:00 … 23:30.
const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const h = String(Math.floor(i / 2)).padStart(2, '0');
  const m = i % 2 ? '30' : '00';
  return `${h}:${m}`;
});

// Editable weekly working hours (FE §6.4): one row per weekday with an enabled
// checkbox and start/end selects. `value` is [{weekday,start,end}] for enabled
// days; `onChange` emits the same shape. Rows where start>=end are flagged.
export function WeeklyHoursEditor({ value = [], onChange }) {
  const byDay = new Map(value.map((h) => [h.weekday, h]));

  const emit = (next) => {
    const rows = [];
    for (let d = 0; d < 7; d++) {
      const row = next.get(d);
      if (row?.enabled) rows.push({ weekday: d, start: row.start, end: row.end });
    }
    onChange(rows);
  };

  const rowState = (d) => {
    const existing = byDay.get(d);
    return { enabled: Boolean(existing), start: existing?.start ?? '09:00', end: existing?.end ?? '17:00' };
  };

  const update = (d, patch) => {
    const next = new Map();
    for (let i = 0; i < 7; i++) next.set(i, { ...rowState(i) });
    next.set(d, { ...next.get(d), ...patch });
    emit(next);
  };

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-slate-700">Weekly hours</p>
      {WEEKDAYS.map((label, d) => {
        const row = rowState(d);
        const invalid = row.enabled && row.start >= row.end;
        return (
          <div key={d} className="flex items-center gap-2 text-sm">
            <label className="flex items-center gap-2 w-24">
              <input
                type="checkbox"
                checked={row.enabled}
                onChange={(e) => update(d, { enabled: e.target.checked })}
              />
              <span className="text-slate-700">{label}</span>
            </label>
            {row.enabled ? (
              <>
                <select
                  value={row.start}
                  onChange={(e) => update(d, { start: e.target.value })}
                  className="rounded-lg border border-slate-300 px-2 py-1"
                >
                  {TIME_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <span className="text-slate-400">–</span>
                <select
                  value={row.end}
                  onChange={(e) => update(d, { end: e.target.value })}
                  className={`rounded-lg border px-2 py-1 ${invalid ? 'border-red-500' : 'border-slate-300'}`}
                >
                  {TIME_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                {invalid && <span className="text-red-600 text-xs">end after start</span>}
              </>
            ) : (
              <span className="text-slate-400">Closed</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default WeeklyHoursEditor;
