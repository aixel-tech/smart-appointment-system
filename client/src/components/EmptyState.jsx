// Empty-state placeholder (FE §4): icon/emoji + message + optional CTA. Shown
// whenever a React Query screen resolves to zero items.
export function EmptyState({ icon = '📭', message, action }) {
  return (
    <div className="text-center py-12">
      <div className="text-4xl">{icon}</div>
      <p className="mt-3 text-slate-500">{message}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export default EmptyState;
