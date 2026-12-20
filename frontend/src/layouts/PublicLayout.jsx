import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Utensils } from 'lucide-react';

export default function PublicLayout({ children }) {
  const { isAuthenticated, user, logout } = useAuth();
  const dashboardPath = user?.role === 'admin' ? '/admin' : user?.role === 'ngo' ? '/ngo' : '/donor';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center text-white">
              <Utensils className="w-5 h-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900">FoodBridge</span>
          </Link>

          <nav className="flex items-center gap-3">
            {isAuthenticated ? (
              <>
                <Link
                  to={dashboardPath}
                  className="px-4 py-2 text-sm font-medium text-white bg-primary hover:bg-secondary rounded-lg transition"
                >
                  Dashboard
                </Link>
                <button
                  onClick={logout}
                  className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 transition"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-primary transition"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 text-sm font-medium text-white bg-primary hover:bg-secondary rounded-lg transition"
                >
                  Get Started
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">{children || <Outlet />}</main>

      <footer className="bg-white border-t border-slate-200 py-6 text-center text-sm text-slate-500">
        FoodBridge — Surplus Food Rescue &amp; NGO Distribution Platform
      </footer>
    </div>
  );
}
