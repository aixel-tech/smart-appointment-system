import { BookingWizard } from '../features/booking/BookingWizard.jsx';

// /book — public until the confirm step, which requires login (FE §3/§5.2).
export function BookingPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold text-slate-900 mb-6">Book an appointment</h1>
      <BookingWizard />
    </div>
  );
}

export default BookingPage;
