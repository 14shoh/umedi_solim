import { lazy, ReactNode, Suspense } from 'react';
import { Navigate, Route, BrowserRouter, Routes } from 'react-router-dom';
import { Spin } from 'antd';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { useAuth } from './auth/AuthContext';
import { isStaffRole, Role } from './types';
import { LoginPage } from './pages/Login/LoginPage';
import { AdminLayout } from './layouts/AdminLayout';
import { DoctorLayout } from './layouts/DoctorLayout';
import { RegisterVisitPage } from './pages/admin/RegisterVisitPage';
import { PatientsPage } from './pages/admin/PatientsPage';
import { QueueControlPage } from './pages/admin/QueueControlPage';
import { DoctorsPage } from './pages/admin/DoctorsPage';
import { ServicesPage } from './pages/admin/ServicesPage';
import { ExpensesPage } from './pages/admin/ExpensesPage';
import { AdminsPage } from './pages/admin/AdminsPage';
import { DoctorQueuePage } from './pages/doctor/DoctorQueuePage';
import { DoctorHistoryPage } from './pages/doctor/DoctorHistoryPage';
import { QueueDisplayPage } from './pages/display/QueueDisplayPage';

// Chart-heavy pages (@ant-design/plots) are code-split so the login and
// kiosk screens — the ones most likely opened on a slow connection — don't
// pay for the charting bundle.
const DashboardPage = lazy(() =>
  import('./pages/admin/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const ReportsPage = lazy(() =>
  import('./pages/admin/ReportsPage').then((m) => ({ default: m.ReportsPage })),
);

function PageFallback() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '20vh' }}>
      <Spin size="large" />
    </div>
  );
}

function HomeRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (isStaffRole(user.role)) return <Navigate to="/doctor" replace />;
  return <Navigate to="/admin" replace />;
}

/** Reception (ADMIN) is scoped to patients only; financial/management pages redirect them away. */
function RequireSuperAdmin({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user?.role !== Role.SUPER_ADMIN) {
    return <Navigate to="/admin/register-visit" replace />;
  }
  return <>{children}</>;
}

function AdminIndexPage() {
  const { user } = useAuth();
  if (user?.role !== Role.SUPER_ADMIN) {
    return <Navigate to="register-visit" replace />;
  }
  return (
    <Suspense fallback={<PageFallback />}>
      <DashboardPage />
    </Suspense>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/display" element={<QueueDisplayPage />} />
        <Route path="/" element={<HomeRedirect />} />

        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={[Role.SUPER_ADMIN, Role.ADMIN]}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminIndexPage />} />
          <Route path="register-visit" element={<RegisterVisitPage />} />
          <Route path="patients" element={<PatientsPage />} />
          <Route path="queue" element={<QueueControlPage />} />
          <Route
            path="doctors"
            element={
              <RequireSuperAdmin>
                <DoctorsPage />
              </RequireSuperAdmin>
            }
          />
          <Route
            path="services"
            element={
              <RequireSuperAdmin>
                <ServicesPage />
              </RequireSuperAdmin>
            }
          />
          <Route
            path="expenses"
            element={
              <RequireSuperAdmin>
                <ExpensesPage />
              </RequireSuperAdmin>
            }
          />
          <Route
            path="reports"
            element={
              <RequireSuperAdmin>
                <Suspense fallback={<PageFallback />}>
                  <ReportsPage />
                </Suspense>
              </RequireSuperAdmin>
            }
          />
          <Route
            path="admins"
            element={
              <RequireSuperAdmin>
                <AdminsPage />
              </RequireSuperAdmin>
            }
          />
        </Route>

        <Route
          path="/doctor"
          element={
            <ProtectedRoute roles={[Role.DOCTOR, Role.SPECIALIST]}>
              <DoctorLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DoctorQueuePage />} />
          <Route path="history" element={<DoctorHistoryPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
