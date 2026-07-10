import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { Button } from '../components/Button.jsx';

// Public / customer shell: top navbar reflecting login state, then the routed
// page (FE §3). Admin routes use a separate AdminLayout (T-024).
export function MainLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out.');
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200">
        <nav className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" className="text-lg font-semibold text-primary">
            Smart Appointments
          </Link>

          <div className="flex items-center gap-2 sm:gap-4 text-sm">
            <NavLink to="/book" className="text-slate-600 hover:text-primary">
              Book
            </NavLink>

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
                <NavLink to="/login" className="text-slate-600 hover:text-primary">
                  Log in
                </NavLink>
                <Link to="/register">
                  <Button variant="primary">Sign up</Button>
                </Link>
              </>
            )}
          </div>
        </nav>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}

export default MainLayout;
