import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { donationApi, reservationApi, organizationApi, geoApi } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import { Plus, X, Check, MapPin, Clock, Package, Sparkles, HandHeart, UserCheck, Navigation, Building2, Phone, ExternalLink, Search } from 'lucide-react';

const toLocalDatetimeInput = (date) => {
  const d = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
};

const DONOR_SCENES = [
  {
    gradient: 'from-emerald-950 via-teal-900 to-slate-950',
    quote: 'No one has ever become poor from giving.',
    author: 'ANNE FRANK',
    tag: 'Helping Hands • Sharing Warmth',
  },
  {
    gradient: 'from-slate-950 via-emerald-900 to-amber-950',
    quote: "Happiness doesn't result from what we get, but from what we give.",
    author: 'BEN CARSON',
    tag: 'Every Plate Counts',
  },
  {
    gradient: 'from-teal-950 via-slate-900 to-emerald-950',
    quote: 'There are people in the world so hungry, that God cannot appear to them except in the form of bread.',
    author: 'MAHATMA GANDHI',
    tag: 'Nourish a Community Today',
  },
];

// Quick-search chips shown above the NGO finder: the 8 major metros plus
// mid-size (Tier-2) cities the OpenStreetMap live search covers well.
const NGO_CITY_FILTERS = [
  'Pune', 'Mumbai', 'Delhi', 'Bengaluru', 'Hyderabad', 'Chennai', 'Jaipur', 'Kolkata',
  'Nagpur', 'Indore', 'Surat', 'Coimbatore', 'Kochi', 'Chandigarh',
  'Lucknow', 'Bhopal', 'Visakhapatnam', 'Nashik', 'Patna', 'Guwahati',
];

export default function DonorDashboard() {
  const { user } = useAuth();
  const [donations, setDonations] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [nearbyNgos, setNearbyNgos] = useState([]);
  const [liveMapNgos, setLiveMapNgos] = useState([]);
  const [mapProvider, setMapProvider] = useState('');
  const [locationQuery, setLocationQuery] = useState('');
  const [resolvedCity, setResolvedCity] = useState('');
  const [userCoords, setUserCoords] = useState(null);
  const [locating, setLocating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [sceneIndex, setSceneIndex] = useState(0);

  const [form, setForm] = useState(() => ({
    title: '',
    description: '',
    category: 'cooked-meal',
    quantity: 10,
    unit: 'plate',
    foodType: 'vegetarian',
    preparedAt: toLocalDatetimeInput(new Date(Date.now() - 30 * 60000)),
    collectBy: toLocalDatetimeInput(new Date(Date.now() + 4 * 3600000)),
    pickupAddress: '',
    storageInfo: '',
    location: null,
  }));

  useEffect(() => {
    const timer = setInterval(() => {
      setSceneIndex((prev) => (prev + 1) % DONOR_SCENES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const loadData = useCallback(async (coords = userCoords) => {
    setLoading(true);
    setError('');
    try {
      const ngoParams = { type: 'ngo', verificationStatus: 'verified' };
      // Location is used only to compute "km away" and sort nearest-first —
      // no hard radius cap, so every registered Partner NGO stays discoverable.
      if (coords) {
        ngoParams.lat = coords.lat;
        ngoParams.lng = coords.lng;
      }
      const [donRes, resRes, ngoRes] = await Promise.all([
        donationApi.list({ mine: 'true', limit: 50 }),
        reservationApi.list(),
        organizationApi.list(ngoParams),
      ]);
      setDonations(donRes.donations || []);
      setReservations(resRes.reservations || []);
      setNearbyNgos(ngoRes.organizations || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [userCoords]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const searchNgosByAddress = async (addressInput) => {
    const query = (addressInput ?? locationQuery).trim();
    if (!query) return;
    setLocating(true);
    setError('');
    try {
      const mapRes = await organizationApi.nearbyPlaces({ address: query, radius: 25000 });
      setLiveMapNgos(mapRes.places || []);
      setMapProvider(mapRes.provider || '');
      setResolvedCity(mapRes.city || query);
      if (mapRes.resolvedLocation?.lat && mapRes.resolvedLocation?.lng) {
        const coords = { lat: mapRes.resolvedLocation.lat, lng: mapRes.resolvedLocation.lng };
        setUserCoords(coords);
        await loadData(coords);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLocating(false);
    }
  };

  const detectNearbyNgos = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setUserCoords(coords);
          const [mapRes] = await Promise.all([
            organizationApi.nearbyPlaces({ lat: coords.lat, lng: coords.lng, radius: 20000 }),
            loadData(coords),
          ]);
          setLiveMapNgos(mapRes.places || []);
          setMapProvider(mapRes.provider || '');
          setResolvedCity(mapRes.city || 'Your GPS Location');
          if (mapRes.city) setLocationQuery(mapRes.city);
        } catch (err) {
          setError(err.message);
        } finally {
          setLocating(false);
        }
      },
      () => {
        setError('Unable to access your GPS location. You can type your city or address instead.');
        setLocating(false);
      }
    );
  };

  const fillFormWithGps = () => {
    if (!navigator.geolocation) {
      setFormError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setFormError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const address = await geoApi.reverseGeocode(latitude, longitude);
          setForm((prev) => ({
            ...prev,
            pickupAddress: address,
            location: { type: 'Point', coordinates: [longitude, latitude], address },
          }));
        } catch (err) {
          setFormError(err.message);
        } finally {
          setLocating(false);
        }
      },
      () => {
        setFormError('Location permission denied. Please enter pickup address manually.');
        setLocating(false);
      }
    );
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        quantity: Number(form.quantity),
        preparedAt: new Date(form.preparedAt).toISOString(),
        collectBy: new Date(form.collectBy).toISOString(),
      };
      if (!payload.location) delete payload.location;
      await donationApi.create(payload);
      setShowModal(false);
      setForm((prev) => ({ ...prev, title: '', description: '', pickupAddress: '', storageInfo: '', location: null }));
      await loadData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelDonation = async (id) => {
    try {
      await donationApi.cancel(id);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRespond = async (reservationId, response) => {
    try {
      await reservationApi.respond(reservationId, { response });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleComplete = async (reservationId) => {
    try {
      await reservationApi.complete(reservationId);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const stats = {
    total: donations.length,
    available: donations.filter((d) => d.status === 'AVAILABLE').length,
    active: donations.filter((d) => ['RESERVED', 'PICKUP_CONFIRMED'].includes(d.status)).length,
    completed: donations.filter((d) => d.status === 'COMPLETED').length,
  };

  const scene = DONOR_SCENES[sceneIndex];

  return (
    <div className="space-y-8">
      <div className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${scene.gradient} animate-drift-bg text-white p-7 sm:p-10 shadow-xl transition-all duration-1000`}>
        <div className="pointer-events-none absolute -right-6 -bottom-6 opacity-15 animate-float-slow">
          <HandHeart className="w-64 h-64 text-amber-300" strokeWidth={1.2} />
        </div>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-400/15 text-amber-300 border border-amber-400/30">
                <Sparkles className="w-3.5 h-3.5" />
                {scene.tag}
              </span>
              <span className="text-xs text-emerald-200/80 font-mono">
                Donor ID: {user?.memberId || user?._id?.slice(-6)?.toUpperCase() || 'DON-000'}
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
              Extend a helping hand, {user?.name?.split(' ')[0] || 'Donor'}.
            </h1>
            <p className="text-sm sm:text-base text-emerald-100/85 max-w-xl leading-relaxed">
              Your surplus food is someone&apos;s warm meal tonight. List your food details below and verified nearby NGOs will collect it from your doorstep.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                onClick={() => setShowModal(true)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-400 text-slate-950 text-sm font-bold hover:bg-amber-300 shadow-lg transition"
              >
                <Plus className="w-4 h-4" />
                Donate Surplus Food
              </button>
              <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 border border-white/15 text-xs text-emerald-100">
                <UserCheck className="w-4 h-4 text-amber-300" />
                {user?.organization?.name || user?.email}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-black/45 backdrop-blur-md border border-white/15 p-7 text-center transition-all duration-700">
            <div className="text-4xl font-serif text-amber-400 leading-none mb-2">&ldquo;</div>
            <p className="text-base sm:text-lg font-serif text-white leading-relaxed min-h-[3.5rem] flex items-center justify-center">
              {scene.quote}
            </p>
            <div className="w-8 h-0.5 bg-amber-400 mx-auto my-3.5" />
            <div className="text-[11px] tracking-[0.22em] font-semibold text-amber-300 uppercase">
              {scene.author}
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">{error}</div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Donations', value: stats.total, accent: 'border-l-emerald-700' },
          { label: 'Available Now', value: stats.available, accent: 'border-l-teal-500' },
          { label: 'Reserved / In Pickup', value: stats.active, accent: 'border-l-amber-500' },
          { label: 'Meals Rescued', value: stats.completed, accent: 'border-l-slate-800' },
        ].map((s) => (
          <div key={s.label} className={`bg-white rounded-2xl border border-slate-200 border-l-4 ${s.accent} p-5 shadow-sm`}>
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{s.label}</div>
            <div className="text-3xl font-bold text-slate-900 mt-1.5">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">My Food Donations</h2>
          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              Loading your donations...
            </div>
          ) : donations.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
              <Package className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-800">No donations posted yet</p>
              <p className="text-xs text-slate-500 mt-1">Click &ldquo;Donate Surplus Food&rdquo; above to list your first donation.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {donations.map((d) => (
                <div key={d._id} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:shadow-md hover:border-emerald-300 transition">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <StatusBadge status={d.status} />
                      <span className="text-xs text-slate-500 capitalize">{d.category} • {d.foodType}</span>
                    </div>
                    <Link to={`/donation/${d._id}`} className="text-base font-semibold text-slate-900 hover:text-primary block">
                      {d.title}
                    </Link>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                      <span className="font-medium text-slate-800">{d.quantity} {d.unit}</span>
                      <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-primary" />{d.pickupAddress}</span>
                      <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-primary" />Collect by {new Date(d.collectBy).toLocaleString()}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      to={`/donation/${d._id}`}
                      className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                    >
                      Details
                    </Link>
                    {['AVAILABLE', 'RESERVED'].includes(d.status) && (
                      <button
                        onClick={() => handleCancelDonation(d._id)}
                        className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Nearby Verified NGOs Section */}
          <div className="pt-4 space-y-4">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Find Nearby NGOs &amp; Shelters</h2>
                  <p className="text-xs text-slate-500">
                    Search any city or area across India, or use your live GPS location
                  </p>
                </div>
                <button
                  onClick={detectNearbyNgos}
                  disabled={locating}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 transition shrink-0"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  {locating ? 'Searching...' : userCoords ? 'Refresh GPS' : 'Use My GPS Location'}
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  searchNgosByAddress();
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={locationQuery}
                    onChange={(e) => setLocationQuery(e.target.value)}
                    placeholder="Enter address, area, or city (e.g., Pune, Mumbai, Delhi, Hyderabad)..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>
                <button
                  type="submit"
                  disabled={locating || !locationQuery.trim()}
                  className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-secondary disabled:opacity-60 transition shrink-0"
                >
                  {locating ? 'Finding...' : 'Find NGOs'}
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500 mr-1">Cities:</span>
                {NGO_CITY_FILTERS.map((city) => (
                  <button
                    key={city}
                    type="button"
                    disabled={locating}
                    onClick={() => {
                      setLocationQuery(city);
                      searchNgosByAddress(city);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition ${
                      resolvedCity?.toLowerCase() === city.toLowerCase()
                        ? 'bg-primary text-white border-primary'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-primary/40 hover:text-primary'
                    }`}
                  >
                    {city}
                  </button>
                ))}
              </div>
            </div>

            {resolvedCity && (
              <div className="text-xs font-semibold text-primary uppercase tracking-wider">
                Showing NGOs &amp; Shelters near {resolvedCity} ({mapProvider === 'google_maps' ? 'Google Maps' : 'OpenStreetMap Live'})
              </div>
            )}

            {liveMapNgos.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {liveMapNgos.map((place) => (
                  <div key={place.id} className="bg-white rounded-2xl border border-emerald-200 p-4 space-y-2 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-primary shrink-0" />
                        <span className="text-sm font-semibold text-slate-900">{place.name}</span>
                      </div>
                      {place.distanceKm !== null && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 text-primary border border-teal-200 shrink-0">
                          {place.distanceKm} km away
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 line-clamp-2">{place.address}</div>
                    <div className="flex items-center justify-between pt-1 text-xs text-slate-600">
                      <span className="capitalize text-[11px] text-slate-400">{place.category || 'NGO'}</span>
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-primary font-semibold hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" /> Open in Maps
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {nearbyNgos.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Registered FoodBridge Partner NGOs {userCoords ? '(nearest first)' : '(across India)'}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {nearbyNgos.map((org) => (
                    <div key={org._id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-primary shrink-0" />
                          <span className="text-sm font-semibold text-slate-900">{org.name}</span>
                        </div>
                        {org.distanceKm !== undefined && org.distanceKm !== null && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 text-primary border border-teal-200 shrink-0">
                            {org.distanceKm} km away
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        {org.location?.address || `${org.address?.street || ''} ${org.address?.city || ''}`}
                      </div>
                      <div className="flex items-center justify-between pt-1 text-xs text-slate-600">
                        <span className="font-mono text-[11px] text-slate-400">{org.registrationNumber || 'Verified NGO'}</span>
                        {org.contactInfo?.phone && (
                          <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3" />{org.contactInfo.phone}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Incoming Volunteer Requests</h2>
          {reservations.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No pickup requests yet.
            </div>
          ) : (
            <div className="space-y-3">
              {reservations.map((r) => (
                <div key={r._id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge status={r.status} />
                    <span className="text-xs text-slate-500">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {r.requester?.organization?.name || r.requester?.name}
                    </div>
                    <div className="text-xs text-slate-500">{r.requester?.email} {r.requester?.phone ? `• ${r.requester.phone}` : ''}</div>
                    <div className="text-xs text-slate-700 mt-1.5 font-medium">
                      Item: {r.donation?.title}
                    </div>
                    {r.notes && <p className="text-xs text-slate-600 mt-1 italic">&ldquo;{r.notes}&rdquo;</p>}
                  </div>

                  {r.status === 'PENDING' && (
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={() => handleRespond(r._id, 'accepted')}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                      >
                        <Check className="w-3.5 h-3.5" /> Accept
                      </button>
                      <button
                        onClick={() => handleRespond(r._id, 'rejected')}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50"
                      >
                        <X className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  )}

                  {r.status === 'ACCEPTED' && (
                    <button
                      onClick={() => handleComplete(r._id)}
                      className="w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                    >
                      Mark Pickup Completed
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Donate Surplus Food</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">{formError}</div>
            )}

            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g., 40 Plates Veg Biryani & Raita"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="cooked-meal">Cooked Meal</option>
                    <option value="vegetarian">Vegetarian</option>
                    <option value="non-vegetarian">Non-Vegetarian</option>
                    <option value="bakery">Bakery</option>
                    <option value="dairy">Dairy</option>
                    <option value="produce">Produce</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Food Type</label>
                  <select
                    value={form.foodType}
                    onChange={(e) => setForm({ ...form, foodType: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="vegetarian">Vegetarian</option>
                    <option value="non-vegetarian">Non-Vegetarian</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Quantity</label>
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    required
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Unit</label>
                  <select
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="plate">Plate</option>
                    <option value="kg">kg</option>
                    <option value="box">Box</option>
                    <option value="pack">Pack</option>
                    <option value="ltr">Litre</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Prepared At</label>
                  <input
                    type="datetime-local"
                    required
                    value={form.preparedAt}
                    onChange={(e) => setForm({ ...form, preparedAt: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Collect By</label>
                  <input
                    type="datetime-local"
                    required
                    value={form.collectBy}
                    onChange={(e) => setForm({ ...form, collectBy: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-700">Pickup Address</label>
                  <button
                    type="button"
                    onClick={fillFormWithGps}
                    disabled={locating}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                  >
                    <Navigation className="w-3 h-3" />
                    {locating ? 'Fetching GPS...' : 'Use My GPS Location'}
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={form.pickupAddress}
                  onChange={(e) => setForm({ ...form, pickupAddress: e.target.value })}
                  placeholder="Full street address and landmark"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Storage &amp; Packaging Info</label>
                <input
                  type="text"
                  value={form.storageInfo}
                  onChange={(e) => setForm({ ...form, storageInfo: e.target.value })}
                  placeholder="e.g., Packed in sealed foil containers"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <textarea
                  rows="2"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-sm text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 disabled:opacity-60"
                >
                  {submitting ? 'Publishing...' : 'Publish Donation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

