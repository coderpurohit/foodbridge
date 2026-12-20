import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { donationApi, reservationApi, reportApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import { ArrowLeft, MapPin, Clock, Package, ShieldAlert, User } from 'lucide-react';

export default function DonationDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const [donation, setDonation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [notes, setNotes] = useState('');
  const [reportReason, setReportReason] = useState('incorrect-info');
  const [reportDesc, setReportDesc] = useState('');
  const [showReport, setShowReport] = useState(false);

  const loadDonation = async () => {
    setLoading(true);
    try {
      const data = await donationApi.getById(id);
      setDonation(data.donation);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDonation();
  }, [id]);

  const handleReserve = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await reservationApi.create({
        donationId: donation._id,
        requestedQuantity: donation.quantity,
        notes,
      });
      setMessage('Pickup request sent to the donor!');
      setNotes('');
      await loadDonation();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReport = async (e) => {
    e.preventDefault();
    try {
      await reportApi.create({
        reportedType: 'donation',
        reportedId: donation._id,
        reason: reportReason,
        description: reportDesc,
      });
      setShowReport(false);
      setReportDesc('');
      setMessage('Report submitted for admin review.');
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <div className="max-w-4xl mx-auto p-8 text-center text-sm text-slate-500">Loading donation details...</div>;
  if (error && !donation) return <div className="max-w-4xl mx-auto p-8 text-center text-sm text-rose-600">{error}</div>;
  if (!donation) return null;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-primary">
        <ArrowLeft className="w-4 h-4" /> Back
      </button>

      {message && <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">{message}</div>}
      {error && <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">{error}</div>}

      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <StatusBadge status={donation.status} />
            <span className="text-xs font-medium px-2.5 py-0.5 rounded bg-slate-100 text-slate-700 capitalize">
              {donation.category} • {donation.foodType}
            </span>
          </div>
          {isAuthenticated && (
            <button
              onClick={() => setShowReport(!showReport)}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-600"
            >
              <ShieldAlert className="w-3.5 h-3.5" /> Report Listing
            </button>
          )}
        </div>

        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{donation.title}</h1>
          <p className="text-slate-600 mt-2 leading-relaxed">{donation.description || 'No additional description provided.'}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-sm">
          <div className="flex items-start gap-2.5">
            <Package className="w-4 h-4 text-primary mt-0.5" />
            <div>
              <div className="text-xs text-slate-500">Quantity</div>
              <div className="font-medium text-slate-900">{donation.quantity} {donation.unit}</div>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-primary mt-0.5" />
            <div>
              <div className="text-xs text-slate-500">Pickup Address</div>
              <div className="font-medium text-slate-900">{donation.pickupAddress}</div>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Clock className="w-4 h-4 text-primary mt-0.5" />
            <div>
              <div className="text-xs text-slate-500">Pickup Window</div>
              <div className="font-medium text-slate-900">
                Prepared: {new Date(donation.preparedAt).toLocaleString()}
                <br />
                Collect by: {new Date(donation.collectBy).toLocaleString()}
              </div>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <User className="w-4 h-4 text-primary mt-0.5" />
            <div>
              <div className="text-xs text-slate-500">Donor</div>
              <div className="font-medium text-slate-900">{donation.donor?.name}</div>
              <div className="text-xs text-slate-500">{donation.donor?.phone || donation.donor?.email}</div>
            </div>
          </div>
        </div>

        {donation.storageInfo && (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm">
            <span className="font-medium text-slate-800">Storage &amp; Handling: </span>
            <span className="text-slate-600">{donation.storageInfo}</span>
          </div>
        )}

        {donation.status === 'AVAILABLE' && user?.role === 'ngo' && (
          <form onSubmit={handleReserve} className="pt-4 border-t border-slate-200 space-y-3">
            <h3 className="text-base font-semibold text-slate-900">Request Pickup</h3>
            <textarea
              rows="2"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add pickup ETA or volunteer details..."
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <button type="submit" className="px-5 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-secondary">
              Send Pickup Request
            </button>
          </form>
        )}

        {!isAuthenticated && donation.status === 'AVAILABLE' && (
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
            <span className="text-sm text-slate-600">Sign in as an NGO to request pickup for this donation.</span>
            <Link to="/login" className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-secondary">
              Sign In
            </Link>
          </div>
        )}

        {showReport && (
          <form onSubmit={handleReport} className="p-4 rounded-xl bg-rose-50/50 border border-rose-200 space-y-3">
            <h4 className="text-sm font-semibold text-rose-900">Report Issue</h4>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="incorrect-info">Incorrect Information</option>
              <option value="expired">Expired Food</option>
              <option value="contaminated">Contaminated / Unsafe</option>
              <option value="spam">Spam</option>
              <option value="other">Other</option>
            </select>
            <textarea
              rows="2"
              value={reportDesc}
              onChange={(e) => setReportDesc(e.target.value)}
              placeholder="Describe the issue..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            />
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700">
              Submit Report
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
