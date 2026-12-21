import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authApi } from '../services/api';
import { MailCheck, AlertCircle, Loader2 } from 'lucide-react';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [status, setStatus] = useState('verifying');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;

    if (!token) {
      setStatus('error');
      setMessage('This verification link is missing its token. Please use the link from your email.');
      return undefined;
    }

    authApi
      .verifyEmail(token)
      .then((data) => {
        if (!active) return;
        setStatus('success');
        setMessage(data.message || 'Your email has been verified. You can now sign in.');
      })
      .catch((err) => {
        if (!active) return;
        setStatus('error');
        setMessage(err.message || 'We could not verify this email link.');
      });

    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-lg p-8 max-w-md w-full text-center">
        {status === 'verifying' && (
          <>
            <div className="w-12 h-12 rounded-2xl bg-teal-50 text-primary flex items-center justify-center mx-auto mb-4">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-1">Verifying your email</h2>
            <p className="text-sm text-slate-600">Just a moment while we confirm your link.</p>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
              <MailCheck className="w-6 h-6" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-1">Email verified</h2>
            <p className="text-sm text-slate-600 mb-6">{message}</p>
            <Link
              to="/login"
              className="w-full inline-flex items-center justify-center py-2.5 px-4 rounded-xl bg-primary text-white font-semibold hover:bg-secondary transition"
            >
              Continue to sign in
            </Link>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-1">Verification failed</h2>
            <p className="text-sm text-slate-600 mb-6">{message}</p>
            <Link
              to="/login"
              className="w-full inline-flex items-center justify-center py-2.5 px-4 rounded-xl bg-primary text-white font-semibold hover:bg-secondary transition"
            >
              Back to sign in
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
