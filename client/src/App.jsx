import { Routes, Route } from 'react-router-dom';
import { MainLayout } from './layouts/MainLayout.jsx';
import { AdminLayout } from './layouts/AdminLayout.jsx';
import { RequireAuth } from './features/auth/RequireAuth.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { BookingPage } from './pages/BookingPage.jsx';
import { BookingSuccessPage } from './pages/BookingSuccessPage.jsx';
import { BookingCancelledPage } from './pages/BookingCancelledPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { AppointmentsPage } from './pages/AppointmentsPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';
import { ForbiddenPage } from './pages/ForbiddenPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage.jsx';
import { AdminAppointmentsPage } from './pages/admin/AdminAppointmentsPage.jsx';
import { AdminServicesPage } from './pages/admin/AdminServicesPage.jsx';
import { AdminProvidersPage } from './pages/admin/AdminProvidersPage.jsx';
import { AdminBlocksPage } from './pages/admin/AdminBlocksPage.jsx';

// Route map (FE §3). Booking, appointments, and admin routes are added in their
// own tickets; T-015 wires the auth spine + guard.
export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/book" element={<BookingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/dashboard"
          element={
            <RequireAuth>
              <DashboardPage />
            </RequireAuth>
          }
        />
        <Route
          path="/booking/success"
          element={
            <RequireAuth>
              <BookingSuccessPage />
            </RequireAuth>
          }
        />
        <Route
          path="/booking/cancelled"
          element={
            <RequireAuth>
              <BookingCancelledPage />
            </RequireAuth>
          }
        />
        <Route
          path="/appointments"
          element={
            <RequireAuth>
              <AppointmentsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/profile"
          element={
            <RequireAuth>
              <ProfilePage />
            </RequireAuth>
          }
        />
        <Route path="/403" element={<ForbiddenPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Admin subtree — guarded once, rendered inside AdminLayout (FE §3). */}
      <Route
        path="/admin"
        element={
          <RequireAuth role="admin">
            <AdminLayout />
          </RequireAuth>
        }
      >
        <Route index element={<AdminDashboardPage />} />
        <Route path="appointments" element={<AdminAppointmentsPage />} />
        <Route path="services" element={<AdminServicesPage />} />
        <Route path="providers" element={<AdminProvidersPage />} />
        <Route path="blocks" element={<AdminBlocksPage />} />
      </Route>
    </Routes>
  );
}
