// White surface card on the slate-50 page background (FE §2).
export function Card({ className = '', children }) {
  return (
    <div className={`bg-white rounded-xl shadow-sm border border-slate-200 ${className}`}>
      {children}
    </div>
  );
}

export default Card;
