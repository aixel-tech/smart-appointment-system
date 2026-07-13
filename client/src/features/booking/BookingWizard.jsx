import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Button } from '../../components/Button.jsx';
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
const providerFallbacks = [
  {
    photo:
      'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=900&q=80',
    rating: '4.9',
    tags: ['Preventative Care', 'Diagnostics'],
    next: 'Tomorrow, 9:00 AM',
  },
  {
    photo:
      'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=900&q=80',
    rating: '4.8',
    tags: ['Cardiology', 'General Health'],
    next: 'Wed, Oct 23',
  },
  {
    photo:
      'https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=900&q=80',
    rating: '5.0',
    tags: ['Sports Rehab', 'Mobility'],
    next: 'Friday, Oct 25',
  },
];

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
  const [readyToReview, setReadyToReview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All Services');

  const step = !serviceId ? 0 : !providerId ? 1 : !readyToReview ? 2 : 3;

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
    if (to <= 2) {
      setSlot(null);
      setReadyToReview(false);
    }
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
    <div className="mx-auto max-w-6xl">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div>
          <Stepper step={step} onJump={reset} />

      {step === 0 && (
        <>
          <div className="mt-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm font-medium text-primary">Step 1 of 4</p>
              <h1 className="mt-2 text-2xl font-semibold tracking-normal text-slate-950">Choose a service</h1>
            </div>
            <label className="relative block md:w-[400px]">
              <span className="sr-only">Search services</span>
              <svg viewBox="0 0 24 24" aria-hidden="true" className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500">
                <path
                  fill="currentColor"
                  d="m20.7 19.3-4.1-4.1a7.5 7.5 0 1 0-1.4 1.4l4.1 4.1 1.4-1.4ZM5.5 10.5a5 5 0 1 1 10 0 5 5 0 0 1-10 0Z"
                />
              </svg>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search services..."
                className="h-12 w-full rounded-lg border border-slate-300 bg-white pl-11 pr-4 text-sm text-slate-900 shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-teal-100"
              />
            </label>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {CATEGORIES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition hover:-translate-y-0.5 ${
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
            <div className="mt-8 grid gap-5 md:grid-cols-2">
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
          <ProviderStep
            service={service}
            providers={providers}
            onChangeService={() => reset(0)}
            onSelectProvider={setProviderId}
          />
        </DataState>
      )}

      {step === 2 && (
        <SlotPicker
          serviceId={serviceId}
          providerId={providerId}
          providers={providers}
          onSelect={(nextSlot) => {
            setSlot(nextSlot);
            setReadyToReview(false);
          }}
          selectedStart={slot?.start}
        />
      )}

      {step === 3 && slot && (
        <ReviewStep
          service={service}
          provider={providers.find((p) => p._id === slot.providerId)}
          slot={slot}
          user={user}
          submitting={submitting}
          onBack={() => {
            setReadyToReview(false);
          }}
          onConfirm={confirm}
        />
      )}

      {step > 0 && step < 3 && (
        <div className="mt-6">
          <Button variant="ghost" onClick={() => reset(step - 1)}>
            ← Back
          </Button>
        </div>
      )}
        </div>
        <BookingSummary
          service={service}
          provider={providerId && providerId !== 'any' ? providers.find((p) => p._id === providerId) : null}
          anyProvider={providerId === 'any'}
          slot={slot}
          canProceed={Boolean(serviceId)}
          step={step}
          onContinue={() => {
            if (step === 2 && slot) setReadyToReview(true);
          }}
        />
      </div>
    </div>
  );
}

function Stepper({ step, onJump }) {
  return (
    <ol className="rounded-xl border border-slate-200 bg-white px-6 py-5 shadow-sm">
      <div className="grid grid-cols-4 gap-4">
      {STEPS.map((label, i) => (
        <li key={label} className="relative">
          {i < STEPS.length - 1 && (
            <div className={`absolute left-9 right-[-2rem] top-4 h-0.5 ${i < step ? 'bg-primary' : 'bg-slate-200'}`} />
          )}
          <button
            type="button"
            disabled={i > step}
            onClick={() => onJump(i)}
            className={`relative z-10 flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold transition ${
              i <= step ? 'bg-primary text-white' : 'bg-slate-200 text-slate-500'
            } ${i < step ? 'cursor-pointer hover:-translate-y-0.5' : ''}`}
          >
            {i + 1}
          </button>
          <span className={`mt-3 block text-sm font-semibold ${i <= step ? 'text-slate-900' : 'text-slate-500'}`}>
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
    <article className="group rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-teal-200 hover:shadow-xl hover:shadow-slate-200">
      <div className="flex items-start justify-between gap-4">
        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-teal-50 text-primary transition group-hover:scale-105 group-hover:bg-primary group-hover:text-white">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
            <path
              fill="currentColor"
              d="M12 3c4.4 3.4 6.7 6.7 6.7 9.8A6.7 6.7 0 0 1 12 19.5a6.7 6.7 0 0 1-6.7-6.7C5.3 9.7 7.6 6.4 12 3Zm0 12.9c2.1-1.7 3.2-3.5 3.2-5.4 0-.4 0-.8-.1-1.2-2.1 1.1-3.4 2.8-3.8 5.1a6.9 6.9 0 0 0-2.5-3.8c-.1.4-.1.8-.1 1.2 0 1.7 1.1 3.1 3.3 4.1Z"
            />
          </svg>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-slate-600">
          {category}
        </span>
      </div>
      <h2 className="mt-6 text-xl font-semibold tracking-normal text-slate-950">{service.name}</h2>
      <p className="mt-3 min-h-12 text-sm leading-6 text-slate-600 line-clamp-2">
        {service.description}
      </p>
      <div className="mt-6 flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-2 font-semibold text-slate-800">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
            <path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 10.6V6h-2v7.4l5 3 1-1.7-4-2.1Z" />
          </svg>
          {service.durationMinutes} mins
        </span>
        <span className="text-xl font-semibold text-primary">{formatPrice(service.price)}</span>
      </div>
      <Button className="mt-6 h-11 w-full shadow-lg shadow-teal-900/15 transition group-hover:-translate-y-0.5" onClick={() => onSelect(service)}>
        Select
      </Button>
    </article>
  );
}

function ProviderStep({ service, providers, onChangeService, onSelectProvider }) {
  return (
    <div className="mt-8 space-y-8">
      <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex min-w-0 items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-primary">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-7 w-7">
              <path fill="currentColor" d="M20 6h-4V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2Zm-10-2h4v2h-4V4Zm5 11h-2v2h-2v-2H9v-2h2v-2h2v2h2v2Z" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Selected Service</p>
            <h2 className="truncate text-lg font-semibold text-slate-950">{service?.name}</h2>
            <p className="mt-1 text-sm text-slate-600">
              {service?.durationMinutes} minutes • {service ? formatPrice(service.price) : ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onChangeService}
          className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-primary-dark"
        >
          Change
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
            <path fill="currentColor" d="m4 17.3-.7 3.4 3.4-.7L18.4 8.3 15.7 5.6 4 17.3ZM20.7 6 18 3.3a1 1 0 0 0-1.4 0l-1.2 1.2 2.7 2.7 1.2-1.2a1 1 0 0 0 0-1.4Z" />
          </svg>
        </button>
      </div>

      <div>
        <h1 className="text-2xl font-semibold tracking-normal text-slate-950">Select a provider</h1>
        <p className="mt-2 text-sm text-slate-600">Choose from our network of qualified specialists.</p>
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <button
          type="button"
          onClick={() => onSelectProvider('any')}
          className="group flex min-h-[340px] flex-col items-center justify-center rounded-xl border-2 border-dashed border-teal-200 bg-white p-6 text-center shadow-sm transition duration-300 hover:-translate-y-1 hover:border-primary hover:shadow-xl hover:shadow-slate-200"
        >
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-teal-50 text-primary transition group-hover:scale-105 group-hover:bg-primary group-hover:text-white">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-10 w-10">
              <path fill="currentColor" d="M16 11c1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3 1.3 3 3 3ZM8 11c1.7 0 3-1.3 3-3S9.7 5 8 5 5 6.3 5 8s1.3 3 3 3Zm0 2c-2.7 0-6 1.3-6 4v2h12v-2c0-2.7-3.3-4-6-4Zm8 0c-.4 0-.8 0-1.2.1.8.7 1.2 1.7 1.2 2.9v3h6v-2c0-2.7-3.3-4-6-4Z" />
            </svg>
          </div>
          <h2 className="mt-6 text-xl font-semibold text-slate-950">Any Available</h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Find the earliest possible time with any qualified provider.
          </p>
          <span className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-lg border border-primary px-4 text-sm font-semibold text-primary transition group-hover:bg-primary group-hover:text-white">
            Select Fastest Option
          </span>
        </button>

        {providers.map((provider, index) => (
          <ProviderCard
            key={provider._id}
            provider={provider}
            fallback={providerFallbacks[index % providerFallbacks.length]}
            onSelect={() => onSelectProvider(provider._id)}
          />
        ))}
      </div>
    </div>
  );
}

function ProviderCard({ provider, fallback, onSelect }) {
  return (
    <article className="group overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-200">
      <div className="relative h-44 overflow-hidden bg-slate-100">
        <img
          src={provider.photoUrl || fallback.photo}
          alt=""
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute right-4 top-4 flex items-center gap-1 rounded-md bg-white/95 px-2 py-1 text-sm font-semibold text-slate-900 shadow-sm">
          <span className="text-amber-600">★</span>
          {fallback.rating}
        </div>
      </div>
      <div className="p-5">
        <h2 className="text-xl font-semibold text-slate-950">{provider.name}</h2>
        <p className="mt-1 text-sm font-semibold text-primary">{provider.title || 'Provider'}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {fallback.tags.map((tag) => (
            <span key={tag} className="rounded bg-slate-100 px-2 py-1 text-[10px] font-semibold uppercase text-slate-600">
              {tag}
            </span>
          ))}
        </div>
        <div className="mt-5 flex items-end justify-between border-t border-slate-200 pt-4">
          <div>
            <p className="text-[10px] font-semibold uppercase text-slate-500">Next available</p>
            <p className="mt-1 text-sm font-semibold leading-4 text-primary">{fallback.next}</p>
          </div>
          <Button className="h-10 px-5" onClick={onSelect}>
            Select
          </Button>
        </div>
      </div>
    </article>
  );
}

function BookingSummary({ service, provider, anyProvider, slot, canProceed, step, onContinue }) {
  const providerLabel = anyProvider ? 'Any available provider' : provider?.name;
  const timeLabel = slot ? formatInBusinessTz(slot.start, 'EEE d MMM, HH:mm') : step < 2 ? 'Select provider first' : 'Please select a time...';

  return (
    <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-md">
        <div className="flex items-center justify-between bg-primary px-6 py-5 text-white">
          <h2 className="text-sm font-semibold uppercase tracking-wider">Booking Summary</h2>
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
            <path fill="currentColor" d="M5 7h14l-1.2 12H6.2L5 7Zm4-4h6l1.5 3h-2.2l-.5-1h-3.6l-.5 1H7.5L9 3Z" />
          </svg>
        </div>
        <div className="p-7">
          {!service ? (
            <div className="text-center">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                <svg viewBox="0 0 24 24" aria-hidden="true" className="h-10 w-10">
                  <path fill="currentColor" d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1.5A2.5 2.5 0 0 1 22 6.5v12a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18.5v-12A2.5 2.5 0 0 1 4.5 4H6V3a1 1 0 0 1 1-1Zm13 8H4v8.5c0 .3.2.5.5.5h15c.3 0 .5-.2.5-.5V10Z" />
                </svg>
              </div>
              <h3 className="mt-6 text-xl font-semibold text-slate-950">Your basket is empty</h3>
              <p className="mt-4 text-sm leading-6 text-slate-600">
                Choose a service from the list to begin your booking journey.
              </p>
            </div>
          ) : (
            <div>
              <h3 className="text-xl font-semibold text-slate-950">Booking Summary</h3>
              <div className="mt-7 space-y-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Service</p>
                  <div className="mt-2 flex items-start justify-between gap-4">
                    <div>
                      <p className="font-semibold text-slate-950">{service.name}</p>
                      <p className="mt-1 text-sm text-slate-600">Duration: {service.durationMinutes} minutes</p>
                    </div>
                    <p className="font-semibold text-slate-950">{formatPrice(service.price)}</p>
                  </div>
                </div>
                <div className="border-t border-slate-200 pt-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Provider</p>
                  <div className="mt-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-sm text-slate-600">
                    {providerLabel || 'Please select a provider...'}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Time Slot</p>
                  <div className="mt-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-sm text-slate-600">
                    {timeLabel}
                  </div>
                </div>
              </div>
              <div className="mt-7 border-t border-slate-200 pt-6">
                <div className="flex items-center justify-between">
                  <span className="text-lg font-semibold text-slate-950">Total</span>
                  <span className="text-xl font-semibold text-primary">{formatPrice(service.price)}</span>
                </div>
              </div>
            </div>
          )}

          <div className="mt-7 border-t border-slate-200 pt-7">
            <Button
              className="h-11 w-full"
              disabled={!canProceed || (step >= 1 && !providerLabel) || (step === 2 && !slot)}
              onClick={onContinue}
            >
              {step === 0 ? 'Proceed to Provider' : step === 1 ? 'Continue to Selection' : step === 2 ? 'Continue to Review' : 'Continue'}
            </Button>
            <p className="mt-5 text-center text-sm font-medium text-slate-400">
              {step === 1 && !providerLabel
                ? 'Select a provider to unlock the next step'
                : step === 2 && !slot
                  ? 'Select a time slot to continue'
                  : 'Secure healthcare booking'}
            </p>
          </div>
        </div>
      </div>
      <div className="rounded-xl border border-teal-200 bg-teal-50 p-6">
        <div className="flex items-center gap-3 text-primary">
          <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-primary text-sm font-semibold">i</span>
          <h3 className="text-lg font-semibold">Flexible Scheduling</h3>
        </div>
        <p className="mt-4 text-sm leading-6 text-slate-700">
          Cancel or reschedule for free up to 24 hours before your appointment time.
        </p>
      </div>
    </aside>
  );
}

function DetailTile({ icon, label, title, subtitle, image }) {
  return (
    <div className="flex items-start gap-4">
      {image ? (
        <img src={image} alt="" className="h-12 w-12 rounded-lg object-cover" />
      ) : (
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-teal-100 text-primary">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6">
            <path fill="currentColor" d={icon} />
          </svg>
        </div>
      )}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        <p className="mt-1 font-semibold text-slate-950">{title}</p>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
    </div>
  );
}

function ReviewStep({ service, provider, slot, user, submitting, onBack, onConfirm }) {
  const providerVisual = providerFallbacks[0];
  const price = service ? formatPrice(service.price) : '';
  const fee = 'Coming soon';

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
      <div className="space-y-6">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center gap-3">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6 text-primary">
              <path fill="currentColor" d="m12 2 8 3v6c0 5-3.4 9.7-8 11-4.6-1.3-8-6-8-11V5l8-3Zm-1 13.2 6-6-1.4-1.4-4.6 4.6-2.1-2.1-1.4 1.4 3.5 3.5Z" />
            </svg>
            <h1 className="text-xl font-semibold text-slate-950">Review your appointment</h1>
          </div>
          <div className="grid gap-6 rounded-lg border border-slate-200 bg-slate-50 p-5 md:grid-cols-2">
            <DetailTile
              label="Service"
              title={service?.name}
              subtitle={`Duration: ${service?.durationMinutes} minutes`}
              icon="M20 6h-4V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2Zm-10-2h4v2h-4V4Zm5 11h-2v2h-2v-2H9v-2h2v-2h2v2h2v2Z"
            />
            <DetailTile
              label="Provider"
              title={provider?.name ?? slot.providerName}
              subtitle={provider?.title || 'Provider'}
              image={provider?.photoUrl || providerVisual.photo}
            />
            <DetailTile
              label="Date & Time"
              title={formatInBusinessTz(slot.start, 'EEEE, MMM d, yyyy')}
              subtitle={formatInBusinessTz(slot.start, 'hh:mm a')}
              icon="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1.5A2.5 2.5 0 0 1 22 6.5v12a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18.5v-12A2.5 2.5 0 0 1 4.5 4H6V3a1 1 0 0 1 1-1Zm13 8H4v8.5c0 .3.2.5.5.5h15c.3 0 .5-.2.5-.5V10Z"
            />
            <DetailTile
              label="Location"
              title="Smart Appointments Clinic"
              subtitle="Location details will be shared after confirmation."
              icon="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5Z"
            />
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-950">Customer information</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Full Name</span>
              <input className="mt-2 h-11 w-full rounded-lg border border-slate-300 px-3 text-sm" defaultValue={user?.name ?? ''} placeholder="John Doe" />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Email Address</span>
              <input className="mt-2 h-11 w-full rounded-lg border border-slate-300 px-3 text-sm" defaultValue={user?.email ?? ''} placeholder="john@example.com" />
            </label>
            <label className="block md:col-span-2">
              <span className="text-sm font-medium text-slate-700">Phone Number</span>
              <input className="mt-2 h-11 w-full rounded-lg border border-slate-300 px-3 text-sm" defaultValue={user?.phone ?? ''} placeholder="+1 (555) 000-0000" />
            </label>
            <label className="block md:col-span-2">
              <span className="text-sm font-medium text-slate-700">Additional Notes (Optional)</span>
              <textarea className="mt-2 min-h-20 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Any special requirements?" />
            </label>
          </div>
        </section>

        <section className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="absolute right-4 top-4 text-7xl text-slate-100">$</div>
          <div className="relative">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-semibold text-slate-950">Payment method</h2>
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold uppercase text-amber-700">
                Coming soon
              </span>
            </div>
            <p className="mt-4 text-sm leading-6 text-slate-600">
              Online card payments are temporarily disabled for this demo. Your appointment will be
              confirmed now and payment can be handled manually.
            </p>
            <div className="mt-5 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
              Card form placeholder - Stripe checkout will be enabled when real payment keys are configured.
            </div>
          </div>
        </section>
      </div>

      <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-950">Order total</h2>
          <div className="mt-6 space-y-4 text-sm">
            <div className="flex justify-between gap-4">
              <span>{service?.name}</span>
              <span className="font-semibold">{price}</span>
            </div>
            <div className="flex justify-between gap-4 text-slate-600">
              <span>Booking Fee</span>
              <span>{fee}</span>
            </div>
            <div className="flex justify-between gap-4 text-primary">
              <span>Promotional Discount</span>
              <span>Rs 0</span>
            </div>
            <div className="border-t border-slate-200 pt-4">
              <div className="flex justify-between text-lg font-semibold">
                <span>Total</span>
                <span className="text-primary">{price}</span>
              </div>
              <p className="mt-2 text-right text-xs text-slate-500">Payment placeholder active</p>
            </div>
          </div>
          <Button className="mt-7 h-12 w-full text-base" loading={submitting} onClick={onConfirm}>
            Confirm Booking
            <span aria-hidden="true">-&gt;</span>
          </Button>
          <button type="button" className="mt-4 w-full text-sm font-medium text-slate-500 hover:text-primary" onClick={onBack}>
            Back to time selection
          </button>
        </section>

        <section className="rounded-xl border border-teal-200 bg-teal-50 p-5">
          <h3 className="font-semibold text-primary">Need help with booking?</h3>
          <p className="mt-3 text-sm leading-6 text-slate-700">
            Our concierge team is available to assist with scheduling.
          </p>
          <p className="mt-4 text-sm font-semibold text-primary">Call +1 (800) 555-0199</p>
        </section>
      </aside>
    </div>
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
