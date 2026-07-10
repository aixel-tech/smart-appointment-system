import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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

export function BookingWizard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params] = useSearchParams();

  // Selections can be seeded from the URL so they survive a login round-trip (FE-06).
  const [serviceId, setServiceId] = useState(params.get('serviceId') || null);
  const [providerId, setProviderId] = useState(params.get('providerId') || null);
  const [slot, setSlot] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const step = !serviceId ? 0 : !providerId ? 1 : !slot ? 2 : 3;

  const servicesQuery = useQuery({ queryKey: ['services'], queryFn: listPublicServices });
  const providersQuery = useQuery({
    queryKey: ['providers', serviceId],
    queryFn: () => listPublicProviders(serviceId),
    enabled: Boolean(serviceId) && step >= 1,
  });

  const services = servicesQuery.data ?? [];
  const providers = providersQuery.data ?? [];
  const service = services.find((s) => s._id === serviceId);

  const reset = (to) => {
    if (to <= 0) setServiceId(null);
    if (to <= 1) setProviderId(null);
    if (to <= 2) setSlot(null);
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
    <div className="max-w-3xl mx-auto">
      <Stepper step={step} onJump={reset} />

      {step === 0 && (
        <DataState
          query={servicesQuery}
          isEmpty={services.length === 0}
          emptyProps={{ icon: '🗓️', message: 'No services available yet.' }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {services.map((s) => (
              <ServiceCard key={s._id} service={s} onSelect={(svc) => setServiceId(svc._id)} ctaLabel="Select" />
            ))}
          </div>
        </DataState>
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
  );
}

function Stepper({ step, onJump }) {
  return (
    <ol className="flex items-center gap-2 mb-6 text-sm">
      {STEPS.map((label, i) => (
        <li key={label} className="flex items-center gap-2">
          <button
            type="button"
            disabled={i > step}
            onClick={() => onJump(i)}
            className={`rounded-full w-6 h-6 flex items-center justify-center text-xs ${
              i <= step ? 'bg-primary text-white' : 'bg-slate-200 text-slate-500'
            } ${i < step ? 'cursor-pointer' : ''}`}
          >
            {i + 1}
          </button>
          <span className={i <= step ? 'text-slate-900' : 'text-slate-400'}>{label}</span>
          {i < STEPS.length - 1 && <span className="text-slate-300">›</span>}
        </li>
      ))}
    </ol>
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
