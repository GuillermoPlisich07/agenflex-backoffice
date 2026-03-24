import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { AuthProvider, useAuth } from './store/AuthContext';
import { BranchProvider } from './store/BranchContext';
import Layout from './components/layout/Layout';
import Login from './components/auth/Login';
import Dashboard from './components/dashboard/Dashboard';
import Bookings from './components/bookings/Bookings';
import Schedules from './components/schedules/Schedules';
import UsersPage from './components/users/Users';
import ServicesPage from './components/services/Services';
import ProductsPage from './components/products/Products';
import BrandingPage from './components/branding/Branding';
import MerchPage from './components/merch/Merch';
import BranchesPage from './components/branches/Branches';
import GalleryPage from './components/gallery/Gallery';
import ClientsPage from './components/clients/Clients';
import ReportsPage from './components/reports/Reports';

function ProtectedRoute({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const { user, isLoading, hasRole } = useAuth();

  if (isLoading) return <div className="min-h-screen flex items-center justify-center text-gray-500">Cargando...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.some(r => hasRole(r))) return <Navigate to="/dashboard" replace />;

  return <>{children}</>;
}

function AppRoutes() {
  const { user, isLoading } = useAuth();

  if (isLoading) return null;

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <Login />} />
      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/bookings" element={<Bookings />} />
        <Route path="/schedules" element={<Schedules />} />
        <Route path="/users" element={<ProtectedRoute roles={['ADMIN']}><UsersPage /></ProtectedRoute>} />
        <Route path="/services" element={<ProtectedRoute roles={['ADMIN']}><ServicesPage /></ProtectedRoute>} />
        <Route path="/products" element={<ProtectedRoute roles={['ADMIN']}><ProductsPage /></ProtectedRoute>} />
        <Route path="/branding" element={<ProtectedRoute roles={['ADMIN']}><BrandingPage /></ProtectedRoute>} />
        <Route path="/merch" element={<ProtectedRoute roles={['ADMIN']}><MerchPage /></ProtectedRoute>} />
        <Route path="/branches" element={<ProtectedRoute roles={['ADMIN']}><BranchesPage /></ProtectedRoute>} />
        <Route path="/gallery" element={<ProtectedRoute roles={['ADMIN']}><GalleryPage /></ProtectedRoute>} />
        <Route path="/clients" element={<ProtectedRoute roles={['ADMIN', 'RECEPCIONISTA']}><ClientsPage /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute roles={['ADMIN']}><ReportsPage /></ProtectedRoute>} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <BranchProvider>
          <AppRoutes />
          <ToastContainer position="top-right" autoClose={3000} />
        </BranchProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
