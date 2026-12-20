import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
      <h1 className="text-5xl font-bold text-slate-900 mb-2">404</h1>
      <p className="text-slate-600 mb-6">The page you are looking for does not exist.</p>
      <Link to="/" className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-secondary transition">
        Back to Home
      </Link>
    </div>
  );
}
