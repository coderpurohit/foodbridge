import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authApi, donationApi, reservationApi } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import { Search, MapPin, Clock, Package, X, ShieldCheck, CheckCircle2, HeartHandshake, BadgeCheck, Navigation, ExternalLink } from 'lucide-react';

export default function NgoDashboard() {
  const { user, refreshUser } = useAuth();
  const [donations, setDonations] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [search, setSearch] = useState('');
  const [foodType, setFoodType] = useState('');
  const [userCoords, setUserCoords] = useState(null);
  const [locating, setLocating] = useState(false);

  const [selectedDonation, setSelectedDonation] = useState(null);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [verifyForm, setVerifyForm] = useState({
    organizationName: user?.organization?.name || '',
    registrationNumber: user?.organization?.registrationNumber || '',
    city: user?.organization?.address?.city || '',
    phone: user?.phone || '',
  });
  const [verifySubmitting, setVerifySubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      setVerifyForm({
        organizationName: user.organization?.name || '',
        registrationNumber: user.organization?.registrationNumber || '',
        city: user.organization?.address?.city || '',
        phone: user.phone || '',
      });
    }
  }, [user]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [donRes, resRes] = await Promise.all([
        donationApi.list({ status: 'AVAILABLE', search: search || undefined, foodType: foodType || undefined, lat: userCoords?.lat, lng: userCoords?.lng }),
        reservationApi.list(),
      ]);
      setDonations(donRes.donations || []);
      setReservations(resRes.reservations || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, foodType, userCoords]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const detectNearbyPickups = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        setError('Unable to access GPS location. Please allow location permission.');
        setLocating(false);
      }
    );
  };
  const handleRequest = async (e) => {
    e.preventDefault();
    if (!selectedDonation) return;
    setSubmitting(true);
    setError('');
    try {
      await reservationApi.create({
        donationId: selectedDonation._id,
        requestedQuantity: selectedDonation.quantity,
        notes,
      });
      setSelectedDonation(null);
      setNotes('');
      setSuccessMsg('Pickup order placed! The donor will confirm shortly.');
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    setVerifySubmitting(true);
    setError('');
    try {
      const res = await authApi.submitNgoVerification(verifyForm);
      setShowVerifyModal(false);
      setSuccessMsg(res.message);
      await refreshUser();
    } catch (err) {
      setError(err.message);
    } finally {
      setVerifySubmitting(false);
    }
  };

  const handleWithdraw = async (id) => {
    try {
      await reservationApi.withdraw(id);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleComplete = async (id) => {
    try {
      await reservationApi.complete(id);
      setSuccessMsg('Rescue order completed! Thank you for serving the community.');
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const tally = {
    totalOrders: reservations.length,
    pending: reservations.filter((r) => r.status === 'PENDING').length,
    active: reservations.filter((r) => r.status === 'ACCEPTED').length,
    completed: reservations.filter((r) => r.status === 'COMPLETED').length,
  };

  return (
    <div className="space-y-7">
      {/* Volunteer Hero + Account & ID Card */}
      <div className="rounded-3xl bg-slate-950 text-white p-7 sm:p-9 shadow-xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-400/15 text-amber-300 border border-amber-400/30">
              <HeartHandshake className="w-3.5 h-3.5" />
              Partner NGO Rescue Hub
            </span>
            <StatusBadge status={user?.verificationStatus || 'pending'} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Welcome, {user?.name || 'Volunteer'}
          </h1>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-mono text-amber-300">
              <BadgeCheck className="w-4 h-4" />
              NGO Partner ID: {user?.memberId || user?._id?.slice(-6)?.toUpperCase() || 'NGO-000'}
            </span>
            <span>Org: {user?.organization?.name || 'Partner NGO'}</span>
            {user?.organization?.registrationNumber && (
              <span>Reg #: {user.organization.registrationNumber}</span>
            )}
            <span>Email: {user?.email}</span>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white/5 border border-white/10 p-6 text-center">
          <div className="text-4xl font-serif text-amber-400 leading-none mb-2">&ldquo;</div>
          <p className="text-base sm:text-lg font-serif text-white leading-relaxed">
            Happiness doesn&apos;t result from what we get, but from what we give.
          </p>
          <div className="w-8 h-0.5 bg-amber-400 mx-auto my-3.5" />
          <div className="text-[11px] tracking-[0.22em] font-semibold text-amber-300 uppercase">
            Ben Carson
          </div>
        </div>
      </div>

      {/* Volunteer Tally */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Orders', value: tally.totalOrders, accent: 'border-l-slate-800' },
          { label: 'Pending Approval', value: tally.pending, accent: 'border-l-amber-500' },
          { label: 'Active Pickups', value: tally.active, accent: 'border-l-sky-500' },
          { label: 'Completed Rescues', value: tally.completed, accent: 'border-l-emerald-600' },
        ].map((item) => (
          <div key={item.label} className={`bg-white rounded-2xl border border-slate-200 border-l-4 ${item.accent} p-5 shadow-sm`}>
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{item.label}</div>
            <div className="text-3xl font-bold text-slate-900 mt-1.5">{item.value}</div>
          </div>
        ))}
      </div>

      {user?.verificationStatus === 'pending' && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-900">
              <div className="font-semibold">NGO Verification Pending</div>
              <p className="text-amber-800 mt-0.5">
                {user?.organization?.registrationNumber
                  ? `Registration #${user.organization.registrationNumber} submitted. An Admin can approve your account in the Admin Console.`
                  : 'Submit your NGO registration details to verify your account. You can still claim pickups meanwhile.'}
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowVerifyModal(true)}
            className="shrink-0 px-4 py-2 rounded-xl bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800 transition"
          >
            {user?.organization?.registrationNumber ? 'Update Verification Info' : 'Verify Account'}
          </button>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">{error}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">Available Surplus Food</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search food or area..."
                  className="pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-primary"
                />
              </div>
              <select
                value={foodType}
                onChange={(e) => setFoodType(e.target.value)}
                className="px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-primary"
              >
                <option value="">All Types</option>
                <option value="vegetarian">Vegetarian</option>
                <option value="non-vegetarian">Non-Veg</option>
              </select>
              <button
                type="button"
                onClick={detectNearbyPickups}
                disabled={locating}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 transition"
              >
                <Navigation className="w-3.5 h-3.5" />
                {locating ? 'Locating...' : userCoords ? 'Nearest Active' : 'Nearest (GPS)'}
              </button>
            </div>
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              Loading available donations...
            </div>
          ) : donations.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              No available donations match your filters right now.
            </div>
          ) : (
            <div className="space-y-3">
              {donations.map((d) => (
                <div key={d._id} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:shadow-md hover:border-amber-300 transition">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <StatusBadge status={d.status} />
                      <span className="text-xs text-slate-500 capitalize">{d.category} • {d.foodType}</span>
                      {d.distanceKm !== undefined && d.distanceKm !== null && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          {d.distanceKm} km away
                        </span>
                      )}
                    </div>
                    <Link to={`/donation/${d._id}`} className="text-base font-semibold text-slate-900 hover:text-primary block">
                      {d.title}
                    </Link>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-800"><Package className="w-3.5 h-3.5 text-amber-600" />{d.quantity} {d.unit}</span>
                      <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-amber-600" />{d.pickupAddress}</span>
                      <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-amber-600" />Collect by {new Date(d.collectBy).toLocaleString()}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.pickupAddress)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                    >
                      <ExternalLink className="w-3 h-3" /> Maps
                    </a>
                    <Link
                      to={`/donation/${d._id}`}
                      className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                    >
                      View
                    </Link>
                    <button
                      onClick={() => setSelectedDonation(d)}
                      className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition"
                    >
                      Claim Pickup
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">My Orders &amp; Rescue History</h2>
          {reservations.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              You have not claimed any pickups yet.
            </div>
          ) : (
            <div className="space-y-3">
              {reservations.map((r) => (
                <div key={r._id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <StatusBadge status={r.status} />
                    <span className="text-[11px] font-mono text-slate-400">
                      Order #{r._id.slice(-6).toUpperCase()}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900">{r.donation?.title || 'Donation'}</div>
                  <div className="text-xs text-slate-600">
                    Qty: {r.requestedQuantity || r.donation?.quantity} {r.donation?.unit} • Donor: {r.donation?.donor?.name || 'Donor'}
                  </div>
                  <div className="text-xs text-slate-500">{r.donation?.pickupAddress}</div>
                  {r.status === 'PENDING' && (
                    <button
                      onClick={() => handleWithdraw(r._id)}
                      className="w-full py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Withdraw Request
                    </button>
                  )}
                  {r.status === 'ACCEPTED' && (
                    <button
                      onClick={() => handleComplete(r._id)}
                      className="w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                    >
                      Confirm Collected
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {selectedDonation && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Claim Pickup Order</h3>
              <button onClick={() => setSelectedDonation(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              Confirm pickup request for <span className="font-semibold text-slate-900">{selectedDonation.title}</span> ({selectedDonation.quantity} {selectedDonation.unit}).
            </p>
            <form onSubmit={handleRequest} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Pickup Notes (ETA, volunteer contact)</label>
                <textarea
                  rows="3"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., Volunteer arriving in 30 mins with insulated van."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setSelectedDonation(null)} className="px-4 py-2 rounded-lg border border-slate-200 text-sm">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700">
                  {submitting ? 'Submitting...' : 'Confirm Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showVerifyModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">NGO Verification Details</h3>
              <button onClick={() => setShowVerifyModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Provide your organization registration details so a FoodBridge Admin can verify your NGO account.
            </p>
            <form onSubmit={handleVerifySubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Organization / NGO Name</label>
                <input
                  type="text"
                  required
                  value={verifyForm.organizationName}
                  onChange={(e) => setVerifyForm({ ...verifyForm, organizationName: e.target.value })}
                  placeholder="e.g., Asha Community Food Bank"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">NGO Registration / Trust ID</label>
                <input
                  type="text"
                  required
                  value={verifyForm.registrationNumber}
                  onChange={(e) => setVerifyForm({ ...verifyForm, registrationNumber: e.target.value })}
                  placeholder="e.g., NGO-KA-2026-1042"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    required
                    value={verifyForm.city}
                    onChange={(e) => setVerifyForm({ ...verifyForm, city: e.target.value })}
                    placeholder="Bengaluru"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Contact Phone</label>
                  <input
                    type="text"
                    required
                    value={verifyForm.phone}
                    onChange={(e) => setVerifyForm({ ...verifyForm, phone: e.target.value })}
                    placeholder="+91-98..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowVerifyModal(false)} className="px-4 py-2 rounded-lg border border-slate-200 text-sm">
                  Cancel
                </button>
                <button type="submit" disabled={verifySubmitting} className="px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700">
                  {verifySubmitting ? 'Submitting...' : 'Submit for Verification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}



