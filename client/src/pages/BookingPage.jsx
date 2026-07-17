import { BookingWizard } from '../features/booking/BookingWizard.jsx';

// /book — service browsing is public; moving beyond service selection requires login.
export function BookingPage() {
  return <BookingWizard />;
}

export default BookingPage;
