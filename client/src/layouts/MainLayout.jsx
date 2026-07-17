import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { Button } from '../components/Button.jsx';

// Public / customer shell: top navbar reflecting login state, then the routed
// page (FE §3). Admin routes use a separate AdminLayout (T-024).
export function MainLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthRoute = ['/login', '/register'].includes(location.pathname);
  const isLoggedOutHome = !user && location.pathname === '/';
  const useSidebar = Boolean(user) && !isAuthRoute;

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out.');
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {useSidebar ? (
        <div className="min-h-screen bg-slate-50 lg:pl-72">
          <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-slate-200 bg-white px-5 py-6 lg:flex lg:flex-col">
            <div>
              <Link to="/dashboard" className="text-xl font-semibold tracking-normal text-primary">
                Smart Appointments
              </Link>

              <nav className="mt-10 space-y-2" aria-label="Primary navigation">
                <SidebarLink to="/dashboard" label="Dashboard" icon="dashboard" />
                <SidebarLink to="/book" label="Book Services" icon="plus" />
                <SidebarLink to="/appointments" label="My Appointments" icon="calendar" />
                {user.role === 'admin' && <SidebarLink to="/admin" label="Admin Console" icon="admin" />}
              </nav>
            </div>

            <div className="mt-auto space-y-3">
              <nav className="space-y-2 border-t border-slate-200 pt-4" aria-label="Account navigation">
                <SidebarLink to="/profile" label="Settings" icon="settings" />
                <SidebarAction label="Help & Support" icon="support" onClick={() => toast('Support center coming soon.')} />
              </nav>

              <div className="rounded-xl bg-teal-50 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">
                    {(user.name?.[0] || user.email?.[0] || 'U').toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-950">{user.name || 'Customer'}</p>
                    <p className="truncate text-xs text-slate-500">{user.email}</p>
                  </div>
                </div>
                <Button variant="ghost" className="mt-4 w-full justify-start" onClick={handleLogout}>
                  Log out
                </Button>
              </div>
            </div>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col">
            <header className="border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
              <div className="flex items-center justify-between gap-3">
                <Link to="/dashboard" className="text-lg font-semibold text-primary">
                  Smart Appointments
                </Link>
                <Button variant="ghost" onClick={handleLogout}>
                  Log out
                </Button>
              </div>
              <nav className="mt-3 flex gap-2 overflow-x-auto pb-1">
                <MobileLink to="/dashboard" label="Dashboard" />
                <MobileLink to="/book" label="Book" />
                <MobileLink to="/appointments" label="Appointments" />
                <MobileLink to="/profile" label="Settings" />
              </nav>
            </header>
            <main className="flex-1 px-4 py-8 lg:px-8 lg:py-10">
              <Outlet />
            </main>
          </div>
        </div>
      ) : (
        <>
      {!isAuthRoute && (
        <header className="bg-white border-b border-slate-200">
          <nav className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
            <div className="flex items-center gap-8">
              <Link to="/" className="text-lg font-semibold text-primary">
                Smart Appointments
              </Link>

              {!user && (
                <div className="hidden items-center gap-6 text-sm md:flex">
                  <a href="/#features" className="text-slate-600 hover:text-primary">
                    Features
                  </a>
                  <a href="/#services" className="text-slate-600 hover:text-primary">
                    Pricing
                  </a>
                  <a href="/#about" className="text-slate-600 hover:text-primary">
                    About
                  </a>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 sm:gap-5 text-sm">
              {user && (
                <NavLink to="/book" className="text-slate-600 hover:text-primary">
                  Book
                </NavLink>
              )}

              {user ? (
                <>
                  {user.role === 'admin' && (
                    <NavLink to="/admin" className="text-slate-600 hover:text-primary">
                      Admin
                    </NavLink>
                  )}
                  <NavLink to="/appointments" className="text-slate-600 hover:text-primary">
                    My appointments
                  </NavLink>
                  <NavLink to="/profile" className="text-slate-600 hover:text-primary">
                    {user.name?.split(' ')[0] ?? 'Profile'}
                  </NavLink>
                  <Button variant="ghost" onClick={handleLogout}>
                    Log out
                  </Button>
                </>
              ) : (
                <>
                  <NavLink to="/book" className="hidden items-center gap-1 text-primary hover:text-primary-dark sm:inline-flex">
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
                      <path
                        fill="currentColor"
                        d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1.5A2.5 2.5 0 0 1 22 6.5v12a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18.5v-12A2.5 2.5 0 0 1 4.5 4H6V3a1 1 0 0 1 1-1Zm13 8H4v8.5c0 .3.2.5.5.5h15c.3 0 .5-.2.5-.5V10Z"
                      />
                    </svg>
                    Book
                  </NavLink>
                  <NavLink to="/login" className="text-slate-600 hover:text-primary">
                    Login
                  </NavLink>
                  <Link to="/register">
                    <Button variant="primary">Sign Up</Button>
                  </Link>
                </>
              )}
            </div>
          </nav>
        </header>
      )}

      <main
        className={
          isAuthRoute || isLoggedOutHome
            ? 'flex-1'
            : 'flex-1 max-w-6xl w-full mx-auto px-4 py-8'
        }
      >
        <Outlet />
      </main>
        </>
      )}
    </div>
  );
}

function SidebarLink({ to, label, icon }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold transition ${
          isActive ? 'bg-primary text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-primary'
        }`
      }
    >
      <NavIcon name={icon} />
      {label}
    </NavLink>
  );
}

function SidebarAction({ label, icon, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-primary"
    >
      <NavIcon name={icon} />
      {label}
    </button>
  );
}

function MobileLink({ to, label }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
          isActive ? 'bg-primary text-white' : 'bg-slate-100 text-slate-600'
        }`
      }
    >
      {label}
    </NavLink>
  );
}

function NavIcon({ name }) {
  const paths = {
    dashboard:
      'M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z',
    calendar:
      'M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1.5A2.5 2.5 0 0 1 22 6.5v12a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18.5v-12A2.5 2.5 0 0 1 4.5 4H6V3a1 1 0 0 1 1-1Zm13 8H4v8.5c0 .3.2.5.5.5h15c.3 0 .5-.2.5-.5V10Z',
    plus: 'M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7V4Z',
    settings:
      'M19.4 13.5c.1-.5.1-1 .1-1.5s0-1-.1-1.5l2-1.5-2-3.5-2.4 1a7.8 7.8 0 0 0-2.6-1.5L14 2h-4l-.4 2.5A7.8 7.8 0 0 0 7 6L4.6 5l-2 3.5 2 1.5c-.1.5-.1 1-.1 1.5s0 1 .1 1.5l-2 1.5 2 3.5 2.4-1a7.8 7.8 0 0 0 2.6 1.5L10 22h4l.4-2.5A7.8 7.8 0 0 0 17 18l2.4 1 2-3.5-2-1.5ZM12 15.5A3.5 3.5 0 1 1 12 8a3.5 3.5 0 0 1 0 7.5Z',
    support:
      'M12 2a8 8 0 0 0-8 8v4a3 3 0 0 0 3 3h1v-7H6a6 6 0 1 1 12 0h-2v7h1a3 3 0 0 0 3-3v-4a8 8 0 0 0-8-8Zm-2 14h4v2h-4v-2Z',
    admin: 'M12 2 3 6v6c0 5 3.8 9.7 9 10 5.2-.3 9-5 9-10V6l-9-4Z',
  };

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 shrink-0">
      <path fill="currentColor" d={paths[name]} />
    </svg>
  );
}

export default MainLayout;
