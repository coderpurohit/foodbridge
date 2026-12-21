import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

import PublicLayout from './layouts/PublicLayout';
import DonorLayout from './layouts/DonorLayout';
import NgoLayout from './layouts/NgoLayout';
import AdminLayout from './layouts/AdminLayout';

import LandingPage from './pages/LandingPage';
import RegisterPage from './pages/RegisterPage';
import LoginPage from './pages/LoginPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import DonorDashboard from './pages/DonorDashboard';
import NgoDashboard from './pages/NgoDashboard';
import AdminDashboard from './pages/AdminDashboard';
import DonationDetails from './pages/DonationDetails';
import NotFound from './pages/NotFound';

function App() {
  return (
    <Router>
      <AuthProvider>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/donor/login" element={<LoginPage forcedRole="donor" />} />
            <Route path="/donor/register" element={<RegisterPage forcedRole="donor" />} />
            <Route path="/ngo/login" element={<LoginPage forcedRole="ngo" />} />
            <Route path="/ngo/register" element={<RegisterPage forcedRole="ngo" />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/donation/:id" element={<DonationDetails />} />
          </Route>

          <Route
            path="/donor"
            element={
              <ProtectedRoute allowedRoles={['donor', 'admin']}>
                <DonorLayout>
                  <DonorDashboard />
                </DonorLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/ngo"
            element={
              <ProtectedRoute allowedRoles={['ngo', 'admin']}>
                <NgoLayout>
                  <NgoDashboard />
                </NgoLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminLayout>
                  <AdminDashboard />
                </AdminLayout>
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<PublicLayout><NotFound /></PublicLayout>} />
        </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;
