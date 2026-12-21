import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/api';
import { z } from 'zod';
import { HeartHandshake, UtensilsCrossed } from 'lucide-react';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const ROLE_CONFIG = {
  donor: {
    label: 'Food Donor',
    quote: 'No one has ever become poor from giving.',
    author: 'ANNE FRANK',
    subtext: 'Share surplus meals from your kitchen, restaurant, or event with those who need it most.',
    demoEmail: 'donor@foodbridge.test',
    accentBg: 'bg-emerald-950',
    badgeClass: 'bg-amber-400/15 text-amber-300 border-amber-400/30',
    registerPath: '/donor/register',
  },
  ngo: {
    label: 'Partner NGO',
    quote: "Happiness doesn't result from what we get, but from what we give.",
    author: 'BEN CARSON',
    subtext: 'Coordinate timely pickups from restaurants, schools, hostels, and weddings across your city.',
    demoEmail: 'ngo@foodbridge.test',
    accentBg: 'bg-slate-950',
    badgeClass: 'bg-amber-400/15 text-amber-300 border-amber-400/30',
    registerPath: '/ngo/register',
  },
};

export default function LoginPage({ forcedRole }) {
  const [searchParams] = useSearchParams();
  const queryRole = searchParams.get('role');
  const effectiveRole = forcedRole || (queryRole === 'ngo' ? 'ngo' : queryRole === 'donor' ? 'donor' : null);

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendInfo, setResendInfo] = useState('');
  const navigate = useNavigate();
  const { login } = useAuth();

  if (!effectiveRole) {
    return (
      <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12">
        <div className="max-w-3xl w-full space-y-6 text-center">
          <h2 className="text-3xl font-bold text-slate-900">Choose Your Portal</h2>
          <p className="text-sm text-slate-600">Select how you would like to sign in to FoodBridge</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
            <Link
              to="/donor/login"
              className="rounded-3xl bg-emerald-950 text-white p-8 text-left hover:shadow-xl transition border border-emerald-800 space-y-3"
            >
              <UtensilsCrossed className="w-8 h-8 text-amber-400" />
              <div className="text-xl font-bold">Food Donor Sign In</div>
              <p className="text-sm text-emerald-100/80">For restaurants, kitchens, hostels &amp; event hosts sharing surplus food.</p>
            </Link>
            <Link
              to="/ngo/login"
              className="rounded-3xl bg-slate-950 text-white p-8 text-left hover:shadow-xl transition border border-slate-800 space-y-3"
            >
              <HeartHandshake className="w-8 h-8 text-amber-400" />
              <div className="text-xl font-bold">Partner NGO Sign In</div>
              <p className="text-sm text-slate-300">For verified NGOs, trusts &amp; shelters claiming surplus food pickups.</p>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeRole = ROLE_CONFIG[effectiveRole];

  const redirectByRole = (role) => {
    if (role === 'admin') navigate('/admin');
    else if (role === 'ngo') navigate('/ngo');
    else navigate('/donor');
  };

  const handleResend = async () => {
    setResending(true);
    setResendInfo('');
    try {
      const res = await authApi.resendVerification(form.email);
      setResendInfo(res.message);
    } catch (err) {
      setResendInfo(err.message);
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNeedsVerification(false);
    setResendInfo('');
    const parsed = loginSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message || 'Invalid input');
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(parsed.data.email, parsed.data.password);
      redirectByRole(user.role);
    } catch (err) {
      if (err.code === 'EMAIL_NOT_VERIFIED') {
        setNeedsVerification(true);
      } else {
        setError(err.message || 'Login failed. Please check your credentials.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-10">
      <div className="max-w-4xl w-full bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
        <div className={`md:col-span-5 ${activeRole.accentBg} text-white p-8 sm:p-10 flex flex-col justify-between`}>
          <div>
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${activeRole.badgeClass}`}>
              {effectiveRole === 'donor' ? <UtensilsCrossed className="w-3.5 h-3.5" /> : <HeartHandshake className="w-3.5 h-3.5" />}
              {activeRole.label} Portal
            </span>
          </div>

          <div className="my-10 text-center">
            <div className="text-5xl font-serif text-amber-400 leading-none mb-4">&ldquo;</div>
            <p className="text-xl sm:text-2xl font-serif leading-relaxed text-white">
              {activeRole.quote}
            </p>
            <div className="w-10 h-0.5 bg-amber-400 mx-auto my-5" />
            <div className="text-xs tracking-[0.22em] font-semibold text-amber-300 uppercase">
              {activeRole.author}
            </div>
          </div>

          <p className="text-xs text-slate-300/90 leading-relaxed text-center">
            {activeRole.subtext}
          </p>
        </div>

        <div className="md:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-3"><Link to="/login" className="text-xs font-medium text-slate-500 hover:text-primary">&larr; Switch Portal (Choose Donor or Partner NGO)</Link></div><h2 className="text-2xl font-bold text-slate-900 mb-1">{activeRole.label} Sign In</h2>
          <p className="text-sm text-slate-500 mb-6">Access your {activeRole.label.toLowerCase()} account</p>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {error}
            </div>
          )}

          {needsVerification && (
            <div className="mb-4 p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 space-y-3">
              <p>
                Your email isn&apos;t verified yet. Please click the verification link we emailed
                you before signing in.
              </p>
              {resendInfo && <p className="text-xs text-amber-800">{resendInfo}</p>}
              <button
                type="button"
                onClick={handleResend}
                disabled={resending}
                className="w-full py-2 px-4 rounded-lg border border-amber-300 text-amber-900 font-semibold hover:bg-amber-100 disabled:opacity-60 transition"
              >
                {resending ? 'Sending...' : 'Resend verification email'}
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-medium text-slate-700">Password</label>
                <Link to="/forgot-password" className="text-xs font-medium text-primary hover:underline">
                  Forgot password?
                </Link>
              </div>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                required
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-primary text-white font-semibold hover:bg-secondary disabled:opacity-60 transition"
            >
              {submitting ? 'Signing in...' : `Sign In as ${activeRole.label}`}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-500">Testing locally?</span>
            <button
              type="button"
              onClick={() => setForm({ email: activeRole.demoEmail, password: 'Password@123' })}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Fill Demo {activeRole.label}
            </button>
          </div>

          <p className="mt-5 text-sm text-center text-slate-600">
            New {activeRole.label}?{' '}
            <Link to={activeRole.registerPath} className="font-semibold text-primary hover:underline">
              Create account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

