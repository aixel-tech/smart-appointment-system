import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { Button } from '../components/Button.jsx';

const NAV = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/appointments', label: 'Appointments' },
  { to: '/admin/services', label: 'Services' },
  { to: '/admin/providers', label: 'Providers' },
  { to: '/admin/blocks', label: 'Blocked time' },
];

// Admin shell: sidebar nav (top bar on mobile) + routed content (FE §3).
export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out.');
    navigate('/');
  };

  const linkClass = ({ isActive }) =>
    `block rounded-lg px-3 py-2 text-sm font-medium ${
      isActive ? 'bg-primary text-white' : 'text-slate-600 hover:bg-slate-100'
    }`;

  return (
    <div className="min-h-screen bg-slate-50 md:flex">
      <aside className="md:w-60 md:min-h-screen bg-white border-b md:border-b-0 md:border-r border-slate-200">
        <div className="px-4 py-4 border-b border-slate-200">
          <p className="font-semibold text-primary">Smart Appointments</p>
          <p className="text-xs text-slate-400">Admin</p>
        </div>
        <nav className="p-3 flex md:block gap-1 overflow-x-auto">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 md:mt-auto border-t border-slate-200 hidden md:block">
          <p className="text-xs text-slate-400 mb-2">{user?.email}</p>
          <Button variant="secondary" className="w-full" onClick={handleLogout}>
            Log out
          </Button>
        </div>
      </aside>

      <main className="flex-1 px-4 py-6 md:px-8 max-w-6xl w-full">
        <Outlet />
      </main>
    </div>
  );
}

export default AdminLayout;
