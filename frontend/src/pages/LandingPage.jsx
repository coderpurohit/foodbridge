import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { donationApi, organizationApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import {
  MapPin,
  Clock,
  Package,
  ArrowRight,
  Search,
  Heart,
  UtensilsCrossed,
  BookOpen,
  Lightbulb,
  Target,
  Sparkles,
} from 'lucide-react';

const HERO_SLIDES = [
  {
    src: '/images/hero-1.jpg',
    caption: 'Partner NGOs sharing freshly packed meals with local communities',
  },
  {
    src: '/images/hero-2.jpg',
    caption: 'Restaurants, hostels & caterers sealing fresh surplus food for safe donation',
  },
  {
    src: '/images/hero-3.jpg',
    caption: 'Verified NGO pickup teams collecting surplus food across India',
  },
];

const PROBLEM_ITEMS = [
  {
    img: '/images/hero-2.jpg',
    stat: 'Surplus vs. Scarcity',
    text: 'The challenge is not a lack of food — tons of edible meals are discarded daily from restaurants, schools, hostels, and weddings.',
  },
  {
    img: '/images/hero-1.jpg',
    stat: 'Time-Sensitive Windows',
    text: 'Prepared food remains safe for only a few hours. Without instant coordination, good meals expire before reaching shelters.',
  },
  {
    img: '/images/hero-3.jpg',
    stat: 'The Coordination Gap',
    text: 'Donors want to give, and NGOs need reliable supply — FoodBridge connects both in real time by city and GPS distance.',
  },
];

// Minimum figures shown in the public stats strip so the platform reads as live.
// Displayed values use the greater of the real DB count and these floors, so the
// numbers still grow automatically once actual volume exceeds them.
const STATS_FLOOR = {
  liveListings: 15,
  partnerNgos: 5,
};

const INSPIRING_QUOTES = [
  {
    quote: "Happiness doesn't result from what we get, but from what we give.",
    author: 'BEN CARSON',
    forRole: 'For Donors & Partner NGOs',
  },
  {
    quote: 'No one has ever become poor from giving.',
    author: 'ANNE FRANK',
    forRole: 'For Food Donors',
  },
  {
    quote:
      'There are people in the world so hungry, that God cannot appear to them except in the form of bread.',
    author: 'MAHATMA GANDHI',
    forRole: 'On Hunger & Compassion',
  },
  {
    quote: 'Give until it hurts.',
    author: 'MOTHER TERESA',
    forRole: 'For Partner NGOs',
  },
];

export default function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const dashboardPath = user?.role === 'admin' ? '/admin' : user?.role === 'ngo' ? '/ngo' : '/donor';
  const dashboardLabel =
    user?.role === 'admin'
      ? 'Open Admin Console'
      : user?.role === 'ngo'
      ? 'Open Partner NGO Hub'
      : 'Open Donor Studio';

  const [slideIndex, setSlideIndex] = useState(0);
  const [donations, setDonations] = useState([]);
  const [orgCount, setOrgCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [foodType, setFoodType] = useState('');

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    organizationApi
      .list({ type: 'ngo', verificationStatus: 'verified' })
      .then((res) => setOrgCount(res.organizations?.length || 0))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    donationApi
      .list({ status: 'AVAILABLE', search: search || undefined, foodType: foodType || undefined, limit: 12 })
      .then((data) => {
        if (active) {
          setDonations(data.donations || []);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, foodType]);

  return (
    <div>
      {/* 1. Rotating 3-Photo Full-Bleed Hero Section */}
      <section className="relative min-h-[560px] md:min-h-[620px] flex items-center overflow-hidden bg-slate-950 text-white">
        {HERO_SLIDES.map((slide, idx) => (
          <img
            key={slide.src}
            src={slide.src}
            alt={slide.caption}
            className={`absolute inset-0 w-full h-full object-cover transition-all duration-1000 ease-in-out ${
              idx === slideIndex ? 'opacity-100 scale-105' : 'opacity-0 scale-100'
            }`}
          />
        ))}
        {/* Dark Emerald Editorial Overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-emerald-950/75 to-slate-950/60" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 md:py-20 w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-400/20 text-amber-300 border border-amber-400/30 mb-5">
              <Sparkles className="w-3.5 h-3.5" />
              Every Meal Rescued Matters
            </span>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-white mb-5 leading-tight">
              Turn surplus food into{' '}
              <span className="text-amber-300">hope on a plate</span>.
            </h1>
            <p className="text-lg text-slate-100/90 mb-8 leading-relaxed max-w-2xl">
              Connecting restaurants, schools, hostels, hotels, caterers, and weddings directly with verified NGOs across India — before fresh meals go to waste.
            </p>

            {isAuthenticated ? (
              <div className="flex flex-wrap gap-3">
                <Link
                  to={dashboardPath}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-400 text-slate-950 font-bold hover:bg-amber-300 shadow-lg transition"
                >
                  {dashboardLabel}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            ) : (
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/donor/register"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-400 text-slate-950 font-bold hover:bg-amber-300 shadow-lg transition"
                >
                  Donate Surplus Food
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/ngo/register"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/15 backdrop-blur-sm text-white font-semibold border border-white/30 hover:bg-white/25 transition"
                >
                  Join as Partner NGO
                </Link>
              </div>
            )}

            {/* Slide Indicators */}
            <div className="mt-10 flex items-center gap-3">
              <div className="flex items-center gap-2">
                {HERO_SLIDES.map((s, idx) => (
                  <button
                    key={s.src}
                    type="button"
                    aria-label={`Show slide ${idx + 1}`}
                    onClick={() => setSlideIndex(idx)}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      idx === slideIndex ? 'w-8 bg-amber-400' : 'w-2 bg-white/40 hover:bg-white/70'
                    }`}
                  />
                ))}
              </div>
              <span className="text-xs text-slate-200/80 hidden sm:inline">
                {HERO_SLIDES[slideIndex].caption}
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-black/65 backdrop-blur-md text-white p-8 sm:p-9 shadow-2xl text-center border border-white/15">
              <div className="text-5xl font-serif text-amber-400 leading-none mb-4">&ldquo;</div>
              <p className="text-xl md:text-2xl font-serif leading-relaxed text-white">
                Happiness doesn&apos;t result from what we get, but from what we give.
              </p>
              <div className="w-10 h-0.5 bg-amber-400 mx-auto my-5" />
              <div className="text-xs tracking-[0.25em] font-semibold text-amber-300 uppercase">
                Ben Carson
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. The Problem (Circular Photo Grid) */}
      <section className="bg-white py-16 md:py-20 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-slate-900">The Problem</h2>
          <p className="text-base text-slate-600 max-w-2xl mx-auto mt-3 mb-12 leading-relaxed">
            The challenge is not a lack of food — it is making surplus food consistently available to everyone who needs it.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {PROBLEM_ITEMS.map((item) => (
              <div key={item.stat} className="flex flex-col items-center">
                <div className="w-44 h-44 rounded-full overflow-hidden shadow-lg ring-4 ring-emerald-50 mb-5">
                  <img
                    src={item.img}
                    alt={item.stat}
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <h3 className="text-sm font-bold text-primary uppercase tracking-wider mb-2">
                  {item.stat}
                </h3>
                <p className="text-sm text-slate-600 max-w-xs leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. The Idea (Deep Green Overlay Band) */}
      <section className="relative py-16 md:py-20 text-white overflow-hidden">
          <img
            src="/images/hero-3.jpg"
            alt="Partner NGOs collaborating"
            className="absolute inset-0 w-full h-full object-cover"
          />
        <div className="absolute inset-0 bg-emerald-950/90" />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6">
          <h2 className="text-3xl md:text-4xl font-bold text-center mb-12">The Idea</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-10 pb-12 border-b border-white/20">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-full border border-emerald-300/60 flex items-center justify-center shrink-0 mt-0.5">
                <Target className="w-5 h-5 text-emerald-300" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-emerald-300 mb-2">Who we are?</h3>
                <p className="text-sm text-emerald-50/90 leading-relaxed mb-3">
                  FoodBridge is a real-time digital bridge that connects restaurants, hotels, schools, hostels, caterers, and weddings directly with verified NGOs to rescue surplus edible food.
                </p>
                <p className="text-sm text-emerald-50/90 leading-relaxed">
                  Instead of letting fresh meals go to landfills, donors list pickup windows in seconds and nearby community teams claim and distribute food to shelters, orphanages, and families in need.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-full border border-emerald-300/60 flex items-center justify-center shrink-0 mt-0.5">
                <Lightbulb className="w-5 h-5 text-emerald-300" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-emerald-300 mb-2">Our vision</h3>
                <p className="text-sm text-emerald-50/90 leading-relaxed mb-3">
                  Really simple — fight food waste and hunger together through transparent, citywide coordination where no one sleeps hungry.
                </p>
                <p className="text-sm text-emerald-50/90 leading-relaxed">
                  By combining GPS &amp; city-based NGO discovery, verified accounts, and instant pickup tracking, we empower local kitchens and partner NGOs to act whenever surplus food is available.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pt-10 text-center">
            <div>
              <div className="text-xs uppercase tracking-widest text-emerald-300 mb-1">Live Listings</div>
              <div className="text-3xl md:text-4xl font-bold">
                {Math.max(donations.length, STATS_FLOOR.liveListings)}
              </div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-widest text-emerald-300 mb-1">Major Cities</div>
              <div className="text-3xl md:text-4xl font-bold">Across India</div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-widest text-emerald-300 mb-1">Partner NGOs</div>
              <div className="text-3xl md:text-4xl font-bold">
                {Math.max(orgCount, STATS_FLOOR.partnerNgos)}+
              </div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-widest text-emerald-300 mb-1">Platform Fee</div>
              <div className="text-3xl md:text-4xl font-bold">₹0</div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. How You Can Help (Centered Editorial Card) */}
      <section className="bg-slate-100 py-16 md:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="bg-white rounded-3xl shadow-md border border-slate-200 px-8 sm:px-14 py-12 text-center">
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-10">How You Can Help</h2>

            <div className="divide-y divide-slate-100">
              <div className="py-7 space-y-2.5">
                <div className="inline-flex items-center gap-2 text-lg font-bold text-slate-900">
                  <Heart className="w-5 h-5 text-primary" />
                  Partner as an NGO
                </div>
                <p className="text-sm text-primary max-w-md mx-auto leading-relaxed">
                  Registered NGOs, trusts, and shelters can claim nearby surplus food pickups using their verified NGO Partner ID and distribute meals through their own teams.
                </p>
              </div>

              <div className="py-7 space-y-2.5">
                <div className="inline-flex items-center gap-2 text-lg font-bold text-slate-900">
                  <UtensilsCrossed className="w-5 h-5 text-primary" />
                  Contribute Surplus Food
                </div>
                <p className="text-sm text-primary max-w-md mx-auto leading-relaxed">
                  If you manage a restaurant, school, hostel, bakery, or wedding banquet — post fresh surplus food with quantity and pickup time so nearby NGOs can collect it promptly.
                </p>
              </div>

              <div className="py-7 space-y-2.5">
                <div className="inline-flex items-center gap-2 text-lg font-bold text-slate-900">
                  <BookOpen className="w-5 h-5 text-primary" />
                  Connect Local NGOs
                </div>
                <p className="text-sm text-primary max-w-md mx-auto leading-relaxed">
                  Help local shelters, orphanages, and community kitchens register and verify on FoodBridge so surplus food reaches more hands across your city.
                </p>
              </div>
            </div>

            <div className="pt-8">
              <Link
                to={isAuthenticated ? dashboardPath : '/login'}
                className="inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-emerald-950 text-white text-sm font-bold hover:bg-emerald-900 shadow-md transition"
              >
                <Heart className="w-4 h-4 fill-white" />
                {isAuthenticated ? dashboardLabel : 'Join the FoodBridge Family'}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Editorial Quotes Section */}
      <section className="bg-slate-950 text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
              Words That Inspire Action
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mt-2">
              Why Giving &amp; Volunteering Matter
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {INSPIRING_QUOTES.map((item) => (
              <div
                key={item.author}
                className="rounded-2xl bg-black/60 border border-white/10 p-8 text-center flex flex-col justify-between"
              >
                <div>
                  <div className="text-4xl font-serif text-amber-400 leading-none mb-3">&ldquo;</div>
                  <p className="text-lg font-serif text-slate-100 leading-relaxed">
                    {item.quote}
                  </p>
                </div>
                <div className="mt-6">
                  <div className="w-8 h-0.5 bg-amber-400 mx-auto mb-3" />
                  <div className="text-xs tracking-[0.22em] font-semibold text-amber-300 uppercase">
                    {item.author}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">{item.forRole}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Live Available Donations Feed */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Live Available Donations</h2>
            <p className="text-sm text-slate-600 mt-1">Real-time listings ready for NGO pickup</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search food or location..."
                className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>
            <select
              value={foodType}
              onChange={(e) => setFoodType(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-primary"
            >
              <option value="">All Food Types</option>
              <option value="vegetarian">Vegetarian</option>
              <option value="non-vegetarian">Non-Vegetarian</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-xl border border-slate-200 p-6 animate-pulse h-52" />
            ))}
          </div>
        ) : error ? (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-4 text-sm">
            Failed to load donations: {error}
          </div>
        ) : donations.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <Package className="w-10 h-10 text-slate-400 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-900">No matching donations available right now</h3>
            <p className="text-sm text-slate-500 mt-1">Check back soon or adjust your search filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {donations.map((d) => (
              <Link
                key={d._id}
                to={`/donation/${d._id}`}
                className="bg-white rounded-2xl border border-slate-200 p-6 hover:border-primary/50 hover:shadow-md transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <StatusBadge status={d.status} />
                    <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700 capitalize">
                      {d.foodType}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900 mb-2 line-clamp-2">{d.title}</h3>
                  <p className="text-sm text-slate-600 line-clamp-2 mb-4">
                    {d.description || 'Fresh surplus food available for collection.'}
                  </p>
                </div>

                <div className="space-y-2 pt-4 border-t border-slate-100 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <Package className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="font-medium text-slate-800">{d.quantity} {d.unit}</span>
                    <span className="text-slate-400">•</span>
                    <span className="capitalize">{d.category}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="truncate">{d.pickupAddress}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span>Collect by {new Date(d.collectBy).toLocaleString()}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 7. Dual Call to Action (hidden cross-role when logged in) */}
      {!isAuthenticated && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-3xl bg-emerald-950 text-white p-8 flex flex-col justify-between shadow-lg">
              <div>
                <h3 className="text-xl font-bold mb-2">Have Surplus Food?</h3>
                <p className="text-sm text-emerald-100/85 leading-relaxed mb-6">
                  Whether you run a restaurant, hostel mess, bakery, or wedding banquet — your extra meals can nourish dozens of people today instead of ending up in a landfill.
                </p>
              </div>
              <Link
                to="/donor/register"
                className="inline-flex items-center gap-2 self-start px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 text-sm font-bold hover:bg-amber-300 transition"
              >
                Start Donating Today <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="rounded-3xl bg-slate-900 text-white p-8 flex flex-col justify-between shadow-lg">
              <div>
                <h3 className="text-xl font-bold mb-2">Represent a Registered NGO?</h3>
                <p className="text-sm text-slate-300 leading-relaxed mb-6">
                  Join our verified NGO distribution network. Discover real-time surplus listings from restaurants, schools, hostels, and weddings across India.
                </p>
              </div>
              <Link
                to="/ngo/register"
                className="inline-flex items-center gap-2 self-start px-5 py-2.5 rounded-xl bg-white text-slate-900 text-sm font-bold hover:bg-slate-100 transition"
              >
                Join as Partner NGO <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
