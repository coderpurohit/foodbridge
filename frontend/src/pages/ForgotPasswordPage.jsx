import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../services/api';
import { Mail, ArrowRight, CheckCircle2 } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await authApi.forgotPassword(email);
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 max-w-md w-full">
        <div className="w-11 h-11 rounded-xl bg-teal-50 text-primary flex items-center justify-center mb-4">
          <Mail className="w-5 h-5" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">Forgot password?</h2>
        <p className="text-sm text-slate-600 mb-6">
          Enter your registered email address to generate a password reset link.
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        )}

        {result ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-medium">{result.message}</div>
                {result.resetUrl && (
                  <p className="text-xs text-emerald-700 mt-1">
                    Local dev mode: click below to open your reset link directly.
                  </p>
                )}
              </div>
            </div>

            {result.resetUrl && (
              <Link
                to={result.resetUrl}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-primary text-white font-medium hover:bg-secondary transition"
              >
                Reset Password Now
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}

            <Link to="/login" className="block text-center text-sm text-slate-600 hover:text-primary">
              Back to Login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-primary text-white font-medium hover:bg-secondary disabled:opacity-60 transition"
            >
              {loading ? 'Generating link...' : 'Send Reset Link'}
            </button>

            <p className="text-sm text-center text-slate-600">
              Remembered your password?{' '}
              <Link to="/login" className="font-medium text-primary hover:underline">
                Sign in
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
