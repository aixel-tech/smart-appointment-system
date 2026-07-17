import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { AdminFooter, AdminIcon, NewAppointmentButton } from '../components/admin/AdminUi.jsx';

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: 'dashboard', end: true },
  { to: '/admin/appointments', label: 'Appointments', icon: 'calendar' },
  { to: '/admin/services', label: 'Services', icon: 'services' },
  { to: '/admin/providers', label: 'Providers', icon: 'providers' },
  { to: '/admin/blocks', label: 'Blocked Time', icon: 'blocks' },
];

// Admin shell: sidebar nav (top bar on mobile) + routed content (FE §3).
export function AdminLayout() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out.');
    navigate('/');
  };

  const linkClass = ({ isActive }) =>
    `relative flex items-center gap-4 px-6 py-4 text-sm font-semibold transition ${
      isActive
        ? 'bg-teal-50 text-primary after:absolute after:right-0 after:top-0 after:h-full after:w-1 after:bg-primary'
        : 'text-slate-600 hover:bg-slate-50 hover:text-primary'
    }`;

  return (
    <div className="min-h-screen bg-slate-50 lg:pl-72">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-slate-300 bg-white lg:flex lg:flex-col">
        <div className="flex items-center gap-3 px-6 py-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary text-white">
            <AdminIcon name="calendar" className="h-6 w-6" />
          </div>
          <div>
            <p className="text-2xl font-semibold tracking-normal text-slate-950">Admin Panel</p>
            <p className="text-sm text-slate-600">Operational View</p>
          </div>
        </div>

        <nav className="mt-4">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
              <AdminIcon name={item.icon} />
              {item.label}
            </NavLink>
          ))}
          <NavLink to="/profile" className={linkClass}>
            <AdminIcon name="settings" />
            Settings
          </NavLink>
        </nav>

        <div className="mt-auto border-t border-slate-300 p-6">
          <NewAppointmentButton />
        </div>

        <div className="border-t border-slate-300 p-4">
          <button
            type="button"
            className="flex w-full items-center gap-4 rounded-lg px-2 py-3 text-left text-sm font-semibold text-slate-600 hover:bg-slate-50 hover:text-primary"
            onClick={() => toast('Support center coming soon.')}
          >
            <AdminIcon name="help" />
            Help
          </button>
          <button
            type="button"
            className="flex w-full items-center gap-4 rounded-lg px-2 py-3 text-left text-sm font-semibold text-red-600 hover:bg-red-50"
            onClick={handleLogout}
          >
            <AdminIcon name="logout" />
            Logout
          </button>
        </div>
      </aside>

      <header className="border-b border-slate-300 bg-white px-4 py-4 lg:hidden">
        <div className="flex items-center justify-between">
          <p className="text-lg font-semibold text-primary">Admin Panel</p>
          <button type="button" className="text-sm font-semibold text-red-600" onClick={handleLogout}>
            Logout
          </button>
        </div>
        <nav className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
                  isActive ? 'bg-primary text-white' : 'bg-slate-100 text-slate-600'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="min-h-screen px-4 py-8 lg:px-10">
        <Outlet />
        <AdminFooter />
      </main>
    </div>
  );
}

export default AdminLayout;
