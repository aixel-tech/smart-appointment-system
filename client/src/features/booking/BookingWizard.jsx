import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Card } from '../../components/Card.jsx';
import { Button } from '../../components/Button.jsx';
import { ServiceCard } from '../../components/ServiceCard.jsx';
import { DataState } from '../../components/DataState.jsx';
import { SlotPicker } from './SlotPicker.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { listPublicServices, listPublicProviders } from '../../api/catalog.js';
import { createAppointment } from '../../api/booking.js';
import { parseApiError } from '../../lib/apiError.js';
import { formatPrice } from '../../lib/format.js';
import { formatInBusinessTz } from '../../lib/time.js';

const STEPS = ['Service', 'Provider', 'Date & time', 'Confirm'];
const CATEGORIES = ['All Services', 'Wellness', 'Health', 'Consultation', 'Therapy'];

function inferCategory(service) {
  const text = `${service.name} ${service.description ?? ''}`.toLowerCase();
  if (text.includes('wellness') || text.includes('cleaning') || text.includes('mobility')) return 'Wellness';
  if (text.includes('health') || text.includes('dental') || text.includes('medical') || text.includes('canal')) {
    return 'Health';
  }
  if (text.includes('consult')) return 'Consultation';
  if (text.includes('therapy') || text.includes('posture')) return 'Therapy';
  return 'Health';
}

export function BookingWizard() {
  const { user, initializing } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params] = useSearchParams();

  // Selections can be seeded from the URL so they survive a login round-trip (FE-06).
  const [serviceId, setServiceId] = useState(params.get('serviceId') || null);
  const [providerId, setProviderId] = useState(params.get('providerId') || null);
  const [slot, setSlot] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All Services');

  const step = !serviceId ? 0 : !providerId ? 1 : !slot ? 2 : 3;

  const servicesQuery = useQuery({ queryKey: ['services'], queryFn: listPublicServices });
  const providersQuery = useQuery({
    queryKey: ['providers', serviceId],
    queryFn: () => listPublicProviders(serviceId),
    enabled: Boolean(user) && Boolean(serviceId) && step >= 1,
  });

  const services = servicesQuery.data ?? [];
  const providers = providersQuery.data ?? [];
  const service = services.find((s) => s._id === serviceId);
  const filteredServices = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return services.filter((svc) => {
      const matchesSearch =
        !needle ||
        svc.name.toLowerCase().includes(needle) ||
        (svc.description ?? '').toLowerCase().includes(needle);
      const matchesCategory = category === 'All Services' || inferCategory(svc) === category;
      return matchesSearch && matchesCategory;
    });
  }, [category, search, services]);

  useEffect(() => {
    if (!initializing && serviceId && !user) {
      const next = `/book?serviceId=${serviceId}${providerId ? `&providerId=${providerId}` : ''}`;
      navigate(`/login?next=${encodeURIComponent(next)}`, { replace: true });
    }
  }, [initializing, navigate, providerId, serviceId, user]);

  const reset = (to) => {
    if (to <= 0) setServiceId(null);
    if (to <= 1) setProviderId(null);
    if (to <= 2) setSlot(null);
  };

  const selectService = (svc) => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/book?serviceId=${svc._id}`)}`);
      return;
    }
    setServiceId(svc._id);
  };

  const confirm = async () => {
    if (!user) {
      const next = `/book?serviceId=${serviceId}&providerId=${providerId}`;
      navigate(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    setSubmitting(true);
    try {
      const { checkoutUrl } = await createAppointment({
        providerId: slot.providerId,
        serviceId,
        start: slot.start,
      });
      window.location.assign(checkoutUrl); // hand off to Stripe
    } catch (err) {
      const { code, message } = parseApiError(err);
      if (code === 'SLOT_TAKEN') {
        toast.error('That slot was just taken — please pick another.');
        setSlot(null); // back to step 3
        qc.invalidateQueries({ queryKey: ['availability'] });
      } else {
        toast.error(message);
      }
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl">
      <div className="grid gap-8 lg:grid-cols-[1fr_390px]">
        <div>
          <Stepper step={step} onJump={reset} />

      {step === 0 && (
        <>
          <div className="mt-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <h1 className="text-4xl font-bold tracking-normal text-slate-950">Choose a Service</h1>
            <label className="relative block md:w-[480px]">
              <span className="sr-only">Search services</span>
              <svg viewBox="0 0 24 24" aria-hidden="true" className="absolute left-5 top-1/2 h-6 w-6 -translate-y-1/2 text-slate-500">
                <path
                  fill="currentColor"
                  d="m20.7 19.3-4.1-4.1a7.5 7.5 0 1 0-1.4 1.4l4.1 4.1 1.4-1.4ZM5.5 10.5a5 5 0 1 1 10 0 5 5 0 0 1-10 0Z"
                />
              </svg>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search services..."
                className="h-16 w-full rounded-lg border border-slate-300 bg-white pl-14 pr-5 text-lg text-slate-900 shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-teal-100"
              />
            </label>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            {CATEGORIES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                className={`rounded-full px-6 py-3 text-lg font-semibold transition hover:-translate-y-0.5 ${
                  category === item ? 'bg-primary text-white shadow-lg shadow-teal-900/15' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <DataState
            query={servicesQuery}
            isEmpty={filteredServices.length === 0}
            emptyProps={{ icon: 'calendar', message: services.length === 0 ? 'No services available yet.' : 'No services match your filters.' }}
          >
            <div className="mt-10 grid gap-6 md:grid-cols-2">
              {filteredServices.map((s) => (
                <BookingServiceCard key={s._id} service={s} onSelect={selectService} />
              ))}
            </div>
          </DataState>
        </>
      )}

      {step === 1 && (
        <DataState
          query={providersQuery}
          isEmpty={providers.length === 0}
          emptyProps={{ icon: '👤', message: 'No providers offer this service yet.' }}
        >
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setProviderId('any')}
              className="w-full text-left rounded-xl border border-slate-300 bg-white p-4 hover:border-primary"
            >
              <p className="font-medium text-slate-900">Any provider</p>
              <p className="text-sm text-slate-500">See every available slot and we&apos;ll assign the provider.</p>
            </button>
            {providers.map((p) => (
              <button
                key={p._id}
                type="button"
                onClick={() => setProviderId(p._id)}
                className="w-full text-left rounded-xl border border-slate-300 bg-white p-4 hover:border-primary"
              >
                <p className="font-medium text-slate-900">{p.name}</p>
                <p className="text-sm text-slate-500">{p.title || 'Provider'}</p>
              </button>
            ))}
          </div>
        </DataState>
      )}

      {step === 2 && (
        <SlotPicker
          serviceId={serviceId}
          providerId={providerId}
          providers={providers}
          onSelect={setSlot}
          selectedStart={slot?.start}
        />
      )}

      {step === 3 && slot && (
        <Card className="p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Confirm your booking</h2>
          <dl className="space-y-2 text-sm">
            <Row label="Service" value={service?.name} />
            <Row label="Provider" value={slot.providerName} />
            <Row label="When" value={formatInBusinessTz(slot.start, 'EEE d MMM yyyy, HH:mm')} />
            <Row label="Price" value={service ? formatPrice(service.price) : ''} />
          </dl>

          {!user && (
            <p className="mt-4 text-sm text-amber-600">
              You&apos;ll need to log in to complete your booking — your selection is kept.
            </p>
          )}

          <div className="mt-6 flex gap-2">
            <Button variant="secondary" onClick={() => setSlot(null)}>
              Back
            </Button>
            <Button onClick={confirm} loading={submitting}>
              {user ? 'Confirm & pay' : 'Log in to continue'}
            </Button>
          </div>
        </Card>
      )}

      {step > 0 && step < 3 && (
        <div className="mt-6">
          <Button variant="ghost" onClick={() => reset(step - 1)}>
            ← Back
          </Button>
        </div>
      )}
        </div>
        <BookingSummary service={service} canProceed={Boolean(serviceId)} />
      </div>
    </div>
  );
}

function Stepper({ step, onJump }) {
  return (
    <ol className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
      <div className="grid grid-cols-4 gap-5">
      {STEPS.map((label, i) => (
        <li key={label} className="relative">
          {i < STEPS.length - 1 && (
            <div className={`absolute left-10 right-[-2.5rem] top-5 h-0.5 ${i < step ? 'bg-primary' : 'bg-slate-200'}`} />
          )}
          <button
            type="button"
            disabled={i > step}
            onClick={() => onJump(i)}
            className={`relative z-10 flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold transition ${
              i <= step ? 'bg-primary text-white' : 'bg-slate-200 text-slate-500'
            } ${i < step ? 'cursor-pointer hover:-translate-y-0.5' : ''}`}
          >
            {i + 1}
          </button>
          <span className={`mt-3 block text-lg font-semibold ${i <= step ? 'text-slate-900' : 'text-slate-500'}`}>
            {label}
          </span>
        </li>
      ))}
      </div>
    </ol>
  );
}

function BookingServiceCard({ service, onSelect }) {
  const category = inferCategory(service);

  return (
    <article className="group rounded-xl border border-slate-200 bg-white p-8 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-teal-200 hover:shadow-xl hover:shadow-slate-200">
      <div className="flex items-start justify-between gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-teal-50 text-primary transition group-hover:scale-105 group-hover:bg-primary group-hover:text-white">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-7 w-7">
            <path
              fill="currentColor"
              d="M12 3c4.4 3.4 6.7 6.7 6.7 9.8A6.7 6.7 0 0 1 12 19.5a6.7 6.7 0 0 1-6.7-6.7C5.3 9.7 7.6 6.4 12 3Zm0 12.9c2.1-1.7 3.2-3.5 3.2-5.4 0-.4 0-.8-.1-1.2-2.1 1.1-3.4 2.8-3.8 5.1a6.9 6.9 0 0 0-2.5-3.8c-.1.4-.1.8-.1 1.2 0 1.7 1.1 3.1 3.3 4.1Z"
            />
          </svg>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold uppercase tracking-wider text-slate-600">
          {category}
        </span>
      </div>
      <h2 className="mt-7 text-3xl font-bold tracking-normal text-slate-950">{service.name}</h2>
      <p className="mt-4 min-h-14 text-lg leading-7 text-slate-700 line-clamp-2">
        {service.description}
      </p>
      <div className="mt-8 flex items-center gap-6 text-lg">
        <span className="inline-flex items-center gap-2 font-semibold text-slate-800">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
            <path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 10.6V6h-2v7.4l5 3 1-1.7-4-2.1Z" />
          </svg>
          {service.durationMinutes} mins
        </span>
        <span className="text-3xl font-bold text-primary">{formatPrice(service.price)}</span>
      </div>
      <Button className="mt-8 h-14 w-full text-lg shadow-lg shadow-teal-900/15 transition group-hover:-translate-y-0.5" onClick={() => onSelect(service)}>
        Select
      </Button>
    </article>
  );
}

function BookingSummary({ service, canProceed }) {
  return (
    <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-md">
        <div className="flex items-center justify-between bg-primary px-8 py-6 text-white">
          <h2 className="text-lg font-bold uppercase tracking-wider">Booking Summary</h2>
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-7 w-7">
            <path fill="currentColor" d="M5 7h14l-1.2 12H6.2L5 7Zm4-4h6l1.5 3h-2.2l-.5-1h-3.6l-.5 1H7.5L9 3Z" />
          </svg>
        </div>
        <div className="p-10 text-center">
          <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-14 w-14">
              <path fill="currentColor" d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1.5A2.5 2.5 0 0 1 22 6.5v12a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18.5v-12A2.5 2.5 0 0 1 4.5 4H6V3a1 1 0 0 1 1-1Zm13 8H4v8.5c0 .3.2.5.5.5h15c.3 0 .5-.2.5-.5V10Z" />
            </svg>
          </div>
          <h3 className="mt-8 text-3xl font-bold text-slate-950">
            {service ? service.name : 'Your basket is empty'}
          </h3>
          <p className="mt-5 text-lg leading-7 text-slate-700">
            {service
              ? `${service.durationMinutes} mins - ${formatPrice(service.price)}`
              : 'Choose a service from the list to begin your booking journey.'}
          </p>
          <div className="mt-8 border-t border-slate-200 pt-8">
            <Button className="h-14 w-full text-lg" disabled={!canProceed}>
              Proceed to Provider
            </Button>
            <p className="mt-6 text-lg font-medium text-slate-400">Secure encrypted booking</p>
          </div>
        </div>
      </div>
      <div className="rounded-xl border border-teal-200 bg-teal-50 p-8">
        <div className="flex items-center gap-4 text-primary">
          <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-primary font-bold">i</span>
          <h3 className="text-xl font-bold">Flexible Scheduling</h3>
        </div>
        <p className="mt-5 text-lg leading-7 text-slate-700">
          Cancel or reschedule for free up to 24 hours before your appointment time.
        </p>
      </div>
    </aside>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-slate-900 font-medium">{value}</dd>
    </div>
  );
}

export default BookingWizard;
