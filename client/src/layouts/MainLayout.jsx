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

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out.');
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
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
    </div>
  );
}

export default MainLayout;
