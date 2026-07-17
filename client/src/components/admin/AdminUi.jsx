import { Link } from 'react-router-dom';
import { Button } from '../Button.jsx';

const ICONS = {
  dashboard: 'M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z',
  calendar:
    'M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1.5A2.5 2.5 0 0 1 22 6.5v12a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18.5v-12A2.5 2.5 0 0 1 4.5 4H6V3a1 1 0 0 1 1-1Zm13 8H4v8.5c0 .3.2.5.5.5h15c.3 0 .5-.2.5-.5V10Z',
  services:
    'M12 3 4 8v8l8 5 8-5V8l-8-5Zm0 2.4L17 8.5 12 11.6 7 8.5l5-3.1ZM6 10.2l5 3.1v4.9l-5-3.1v-4.9Zm7 8v-4.9l5-3.1v4.9l-5 3.1Z',
  providers:
    'M16 11c1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3 1.3 3 3 3ZM8 11c1.7 0 3-1.3 3-3S9.7 5 8 5 5 6.3 5 8s1.3 3 3 3Zm0 2c-2.7 0-6 1.3-6 4v2h12v-2c0-2.7-3.3-4-6-4Zm8 0c-.4 0-.8 0-1.2.1.8.7 1.2 1.7 1.2 2.9v3h6v-2c0-2.7-3.3-4-6-4Z',
  blocks:
    'M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1.5A2.5 2.5 0 0 1 22 6.5v12a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18.5v-12A2.5 2.5 0 0 1 4.5 4H6V3a1 1 0 0 1 1-1Zm13 8H4v8.5c0 .3.2.5.5.5h15c.3 0 .5-.2.5-.5V10Zm-5.7 2.3L12 14.6l-2.3-2.3-1.4 1.4 2.3 2.3-2.3 2.3 1.4 1.4 2.3-2.3 2.3 2.3 1.4-1.4-2.3-2.3 2.3-2.3-1.4-1.4Z',
  settings:
    'M19.4 13.5c.1-.5.1-1 .1-1.5s0-1-.1-1.5l2-1.5-2-3.5-2.4 1a7.8 7.8 0 0 0-2.6-1.5L14 2h-4l-.4 2.5A7.8 7.8 0 0 0 7 6L4.6 5l-2 3.5 2 1.5c-.1.5-.1 1-.1 1.5s0 1 .1 1.5l-2 1.5 2 3.5 2.4-1a7.8 7.8 0 0 0 2.6 1.5L10 22h4l.4-2.5A7.8 7.8 0 0 0 17 18l2.4 1 2-3.5-2-1.5ZM12 15.5A3.5 3.5 0 1 1 12 8a3.5 3.5 0 0 1 0 7.5Z',
  plus: 'M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7V4Z',
  search:
    'M10 4a6 6 0 1 1 0 12 6 6 0 0 1 0-12Zm0-2a8 8 0 1 0 4.9 14.3l4.4 4.4 1.4-1.4-4.4-4.4A8 8 0 0 0 10 2Z',
  export:
    'M12 3v10.2l3.6-3.6L17 11l-6 6-6-6 1.4-1.4 3.6 3.6V3h2Zm-7 16h14v2H5v-2Z',
  help:
    'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 17.5a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4Zm1.1-4.4h-2v-.7c0-1.2.7-1.9 1.6-2.5.8-.5 1.4-.9 1.4-1.8 0-.9-.8-1.5-1.9-1.5-1 0-1.8.5-2.4 1.3L8.4 8.7c.9-1.2 2.2-1.9 3.9-1.9 2.4 0 4 1.3 4 3.2 0 1.7-1 2.5-2 3.1-.8.5-1.2.9-1.2 1.6v.4Z',
  logout:
    'M10 4H5v16h5v-2H7V6h3V4Zm6.6 4.4-1.4 1.4 1.2 1.2H10v2h6.4l-1.2 1.2 1.4 1.4L20.4 12l-3.8-3.6Z',
  money:
    'M4 6h16v12H4V6Zm2 2v8h12V8H6Zm6 1a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z',
  trend: 'M4 17h16v2H4v-2Zm2-3 4-4 3 3 5-7 1.6 1.2-6.4 9-3.1-3.1-2.7 2.7L6 14Z',
};

export function AdminIcon({ name, className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path fill="currentColor" d={ICONS[name]} />
    </svg>
  );
}

export function AdminPageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-7 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
      <div>
        <h1 className="text-3xl font-semibold tracking-normal text-slate-950">{title}</h1>
        {subtitle && <p className="mt-2 text-base text-slate-600">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </div>
  );
}

export function AdminPanel({ className = '', children }) {
  return <div className={`rounded-xl border border-slate-300 bg-white shadow-sm ${className}`}>{children}</div>;
}

export function AdminStatCard({ label, value, delta, icon = 'trend', tone = 'light' }) {
  const dark = tone === 'dark';
  return (
    <AdminPanel className={`p-5 ${dark ? 'border-primary bg-primary text-white' : ''}`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className={`text-xs font-semibold uppercase tracking-[0.14em] ${dark ? 'text-white/80' : 'text-slate-600'}`}>
            {label}
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <p className="text-3xl font-semibold tracking-normal">{value}</p>
            {delta && (
              <span className={`text-xs font-semibold ${String(delta).startsWith('-') ? 'text-red-600' : dark ? 'text-teal-100' : 'text-primary'}`}>
                {delta}
              </span>
            )}
          </div>
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${dark ? 'bg-white/15' : 'bg-teal-50 text-primary'}`}>
          <AdminIcon name={icon} />
        </div>
      </div>
    </AdminPanel>
  );
}

export function AdminSearch({ value, onChange, placeholder }) {
  return (
    <label className="relative block">
      <span className="sr-only">{placeholder}</span>
      <AdminIcon name="search" className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-11 w-full rounded-lg border border-slate-300 bg-slate-50 pl-10 pr-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
      />
    </label>
  );
}

export function AdminSelect({ label, value, onChange, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
      >
        {children}
      </select>
    </label>
  );
}

export function AdminStatusPill({ status }) {
  const styles = {
    confirmed: 'bg-teal-50 text-primary',
    pending_payment: 'bg-amber-50 text-amber-700',
    completed: 'bg-slate-100 text-slate-600',
    cancelled: 'bg-red-50 text-red-700',
    no_show: 'bg-orange-50 text-orange-700',
    expired: 'bg-slate-100 text-slate-400',
    active: 'bg-teal-50 text-primary',
    inactive: 'bg-slate-100 text-slate-500',
    available: 'bg-teal-50 text-primary',
    booked: 'bg-red-50 text-red-700',
    leave: 'bg-indigo-50 text-indigo-700',
  };
  const labels = {
    pending_payment: 'Pending',
    no_show: 'No-show',
    booked: 'Fully booked',
    leave: 'On leave',
  };
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold uppercase ${styles[status] ?? styles.completed}`}>
      {labels[status] ?? String(status || 'unknown').replace('_', ' ')}
    </span>
  );
}

export function InitialAvatar({ name, image, tone = 'teal' }) {
  const initials = String(name || 'User')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const tones = {
    teal: 'bg-teal-50 text-primary',
    blue: 'bg-blue-100 text-slate-700',
    peach: 'bg-orange-100 text-slate-800',
    slate: 'bg-slate-100 text-slate-700',
  };
  if (image) {
    return <img src={image} alt="" className="h-11 w-11 rounded-full object-cover" loading="lazy" />;
  }
  return <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${tones[tone]}`}>{initials}</div>;
}

export function AdminFooter() {
  return (
    <footer className="mt-12 border-t border-slate-300 py-5 text-sm text-slate-600">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <p>© 2024 Smart Appointments. All rights reserved.</p>
        <div className="flex flex-wrap gap-6">
          <a href="#" className="hover:text-primary">Privacy Policy</a>
          <a href="#" className="hover:text-primary">Terms of Service</a>
          <a href="#" className="hover:text-primary">Contact Support</a>
          <a href="#" className="hover:text-primary">Security</a>
        </div>
      </div>
    </footer>
  );
}

export function NewAppointmentButton({ className = '' }) {
  return (
    <Link to="/book" className={className}>
      <Button className="h-12 w-full justify-center gap-2">
        <AdminIcon name="plus" />
        New Appointment
      </Button>
    </Link>
  );
}
