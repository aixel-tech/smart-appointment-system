import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button.jsx';
import { ServiceCard } from '../components/ServiceCard.jsx';
import { DataState } from '../components/DataState.jsx';
import { listPublicServices } from '../api/catalog.js';

// Landing (FE §5.1): hero + a grid of bookable services. Selecting one deep-links
// into the wizard with the service preselected.
export function LandingPage() {
  const navigate = useNavigate();
  const query = useQuery({ queryKey: ['services'], queryFn: listPublicServices });
  const services = query.data ?? [];

  return (
    <div>
      <section className="text-center py-12">
        <h1 className="text-4xl font-semibold text-slate-900">Book appointments online</h1>
        <p className="mt-3 text-slate-600 max-w-xl mx-auto">
          See real-time availability, pick a slot, and pay securely — no phone calls.
        </p>
        <Button className="mt-6 px-6 py-3 text-base" onClick={() => navigate('/book')}>
          Book an appointment
        </Button>
      </section>

      <section>
        <h2 className="text-xl font-semibold text-slate-900 mb-4">Our services</h2>
        <DataState
          query={query}
          isEmpty={services.length === 0}
          emptyProps={{ icon: '🗓️', message: 'No services available yet — check back soon.' }}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((s) => (
              <ServiceCard
                key={s._id}
                service={s}
                onSelect={(svc) => navigate(`/book?serviceId=${svc._id}`)}
              />
            ))}
          </div>
        </DataState>
      </section>
    </div>
  );
}

export default LandingPage;
