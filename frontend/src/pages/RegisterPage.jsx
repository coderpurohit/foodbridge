import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/api';
import { z } from 'zod';
import { Check, X, Mail, MailCheck, AlertCircle } from 'lucide-react';

const BLOCKED_EMAIL_DOMAINS = new Set([
  'example.com',
  'exam.com',
  'test.com',
  'fake.com',
  'mailinator.com',
  'tempmail.com',
  'yopmail.com',
]);

const normalizePhone = (val) => String(val || '').replace(/[\s\-()]/g, '').replace(/^\+91/, '');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(50),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address')
    .refine((email) => {
      const domain = email.split('@')[1]?.toLowerCase() || '';
      return !BLOCKED_EMAIL_DOMAINS.has(domain) && /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(domain);
    }, 'Please use a genuine email address (not example.com or fake domains)'),
  phone: z
    .string()
    .trim()
    .min(1, 'Mobile number is required')
    .refine((val) => /^[6-9]\d{9}$/.test(normalizePhone(val)), {
      message: 'Enter a valid 10-digit Indian mobile number (starting with 6–9)',
    }),
  role: z.enum(['donor', 'ngo']),
  organizationName: z.string().trim().optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must include at least 1 uppercase letter')
    .regex(/[a-z]/, 'Password must include at least 1 lowercase letter')
    .regex(/[0-9]/, 'Password must include at least 1 number')
    .regex(/[^A-Za-z0-9]/, 'Password must include at least 1 special character (!@#$%^&*)'),
});

const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: '1 uppercase letter (A–Z)', test: (p) => /[A-Z]/.test(p) },
  { label: '1 lowercase letter (a–z)', test: (p) => /[a-z]/.test(p) },
  { label: '1 number (0–9)', test: (p) => /[0-9]/.test(p) },
  { label: '1 special character (!@#$%)', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

export default function RegisterPage({ forcedRole }) {
  const [searchParams] = useSearchParams();
  const queryRole = searchParams.get('role');
  const initialRole = forcedRole || (queryRole === 'ngo' ? 'ngo' : 'donor');
  const isLocked = Boolean(forcedRole || queryRole);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: initialRole,
    organizationName: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pending, setPending] = useState(null);
  const [resending, setResending] = useState(false);
  const navigate = useNavigate();
  const { register } = useAuth();

  const handlePhoneChange = (e) => {
    const cleaned = e.target.value.replace(/[^\d+\s-]/g, '').slice(0, 14);
    setForm({ ...form, phone: cleaned });
  };

  const handleResend = async () => {
    if (!pending?.email) return;
    setResending(true);
    setPending((prev) => ({ ...prev, resendMessage: '', resendError: '' }));
    try {
      const res = await authApi.resendVerification(pending.email);
      setPending((prev) => ({ ...prev, resendMessage: res.message }));
    } catch (err) {
      setPending((prev) => ({ ...prev, resendError: err.message }));
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const parsed = registerSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message || 'Please fix the highlighted fields.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await register({
        ...parsed.data,
        organizationType: parsed.data.role,
      });
      if (result.requiresEmailVerification) {
        setPending(result);
      } else if (result.user) {
        navigate(result.user.role === 'ngo' ? '/ngo' : '/donor');
      }
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const roleLabel = form.role === 'ngo' ? 'Partner NGO' : 'Food Donor';
  const loginLink = form.role === 'ngo' ? '/ngo/login' : '/donor/login';

  if (pending) {
    return (
      <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-lg p-8 max-w-md w-full text-center">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-primary flex items-center justify-center mx-auto mb-4">
            <MailCheck className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-1">Verify your email</h2>
          <p className="text-sm text-slate-600 mb-4">{pending.message}</p>

          {!pending.emailSent && (
            <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2 text-left">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                We couldn&apos;t reach the mail server just now, so the verification email may not
                have arrived. Use the button below to try again.
              </span>
            </div>
          )}

          {pending.verifyUrl && (
            <Link
              to={pending.verifyUrl}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-primary text-white font-semibold hover:bg-secondary transition mb-3"
            >
              Open verification link (local dev)
            </Link>
          )}

          {pending.resendMessage && (
            <p className="mb-3 text-xs text-emerald-700">{pending.resendMessage}</p>
          )}
          {pending.resendError && (
            <p className="mb-3 text-xs text-rose-700">{pending.resendError}</p>
          )}

          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-60 transition"
          >
            {resending ? 'Sending...' : 'Resend verification email'}
          </button>

          <p className="mt-6 text-sm text-slate-600">
            Already verified?{' '}
            <Link to={loginLink} className="font-semibold text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-lg p-8 max-w-md w-full">
        <h2 className="text-2xl font-bold text-slate-900 mb-1">Register as {roleLabel}</h2>
        <p className="text-sm text-slate-600 mb-6">
          {form.role === 'ngo'
            ? 'Register your NGO, trust, or shelter to claim surplus food from donors in your city.'
            : 'Create your donor account for restaurants, schools, hostels, hotels, or weddings.'}
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLocked && (
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
              {[
                { value: 'donor', label: 'Food Donor' },
                { value: 'ngo', label: 'Partner NGO' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setForm({ ...form, role: opt.value })}
                  className={`py-2 text-sm font-medium rounded-md transition ${
                    form.role === opt.value
                      ? 'bg-white text-primary shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Bharat Purohit"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-primary"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Genuine Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="name@gmail.com"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-primary"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Mobile Number</label>
              <input
                type="tel"
                value={form.phone}
                onChange={handlePhoneChange}
                placeholder="9876543210"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-primary"
                required
              />
              <p className="text-[11px] text-slate-400 mt-1">10-digit Indian mobile</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Organization</label>
              <input
                type="text"
                value={form.organizationName}
                onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
                placeholder={form.role === 'ngo' ? 'NGO Name' : 'Restaurant / Hostel'}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Strong Password</label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Min 8 chars, e.g. Food@2026"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-primary"
              required
            />
            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1">
              {PASSWORD_RULES.map((rule) => {
                const ok = rule.test(form.password);
                return (
                  <div
                    key={rule.label}
                    className={`flex items-center gap-1.5 text-[11px] ${
                      ok ? 'text-emerald-700 font-medium' : 'text-slate-400'
                    }`}
                  >
                    {ok ? <Check className="w-3 h-3 text-emerald-600" /> : <X className="w-3 h-3 text-slate-300" />}
                    <span>{rule.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-xl bg-primary text-white font-semibold hover:bg-secondary disabled:opacity-60 transition"
          >
            {submitting ? 'Creating account...' : `Create ${roleLabel} Account`}
          </button>
        </form>

        <p className="mt-6 text-sm text-center text-slate-600">
          Already registered?{' '}
          <Link to={loginLink} className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
