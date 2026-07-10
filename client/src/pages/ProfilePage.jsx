import { useAuth } from '../features/auth/AuthContext.jsx';

// Minimal profile view — proves the guarded route + restored session work.
// The editable form (name/phone via PATCH /me) is fleshed out in T-064.
export function ProfilePage() {
  const { user } = useAuth();
  return (
    <div className="max-w-md mx-auto bg-white rounded-xl shadow-sm p-8">
      <h1 className="text-2xl font-semibold text-slate-900">Your profile</h1>
      <dl className="mt-6 space-y-3 text-sm">
        <div className="flex justify-between">
          <dt className="text-slate-500">Name</dt>
          <dd className="text-slate-900">{user?.name}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-500">Email</dt>
          <dd className="text-slate-900">{user?.email}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-500">Phone</dt>
          <dd className="text-slate-900">{user?.phone || '—'}</dd>
        </div>
      </dl>
    </div>
  );
}

export default ProfilePage;
