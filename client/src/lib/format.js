// Price is stored in the smallest currency unit (paisa); display as "Rs 2,000"
// (FE §1). One helper everywhere — no ad-hoc formatting.
export function formatPrice(paisa) {
  const rupees = (paisa ?? 0) / 100;
  return `Rs ${rupees.toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;
}

// Rupees (form input) ↔ paisa (API). Admin forms take rupees; convert at the edge.
export const rupeesToPaisa = (rupees) => Math.round(Number(rupees) * 100);
export const paisaToRupees = (paisa) => (paisa ?? 0) / 100;

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
