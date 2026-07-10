import { Card } from './Card.jsx';
import { Button } from './Button.jsx';
import { formatPrice } from '../lib/format.js';

// Service tile used on the landing page and booking step 1 (FE §5.1).
export function ServiceCard({ service, onSelect, ctaLabel = 'Book' }) {
  return (
    <Card className="p-5 flex flex-col">
      <h3 className="text-lg font-medium text-slate-900">{service.name}</h3>
      {service.description && (
        <p className="mt-1 text-sm text-slate-500 line-clamp-3">{service.description}</p>
      )}
      <div className="mt-3 text-sm text-slate-600">
        {service.durationMinutes} min · {formatPrice(service.price)}
      </div>
      <Button className="mt-4 self-start" onClick={() => onSelect(service)}>
        {ctaLabel}
      </Button>
    </Card>
  );
}

export default ServiceCard;
