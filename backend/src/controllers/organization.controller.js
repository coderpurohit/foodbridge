import { Organization } from '../models/Organization.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const toRad = (deg) => (deg * Math.PI) / 180;
// Nominatim often returns city names suffixed with "City", "Municipal
// Corporation", etc. Strip that so keyword/POI lookups use the plain city name.
const normalizeCity = (name = '') =>
  String(name)
    .replace(/\s*\(.*?\)\s*/g, ' ')
    .replace(
      /\s+(city|municipal corporation|municipality|urban agglomeration|metropolitan area|district)$/i,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();
const calcDistanceKm = (lat1, lng1, lat2, lng2) => {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
};

export const listOrganizations = asyncHandler(async (req, res) => {
  const { type, verificationStatus, lat, lng, radiusKm } = req.query;
  const filter = { isActive: true };
  if (type) filter.type = type;
  if (verificationStatus) filter.verificationStatus = verificationStatus;

  let organizations = await Organization.find(filter).sort({ createdAt: -1 }).lean();

  const userLat = lat !== undefined ? Number(lat) : null;
  const userLng = lng !== undefined ? Number(lng) : null;
  const maxRadius = radiusKm !== undefined ? Number(radiusKm) : null;

  if (Number.isFinite(userLat) && Number.isFinite(userLng)) {
    organizations = organizations
      .map((org) => {
        const coords = org.location?.coordinates;
        if (Array.isArray(coords) && coords.length === 2) {
          return { ...org, distanceKm: calcDistanceKm(userLat, userLng, coords[1], coords[0]) };
        }
        return { ...org, distanceKm: null };
      })
      .filter((org) => maxRadius === null || (org.distanceKm !== null && org.distanceKm <= maxRadius))
      .sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
  }

  res.json({ organizations });
});

async function geocodeAddress(address, googleKey, diag = {}) {
  if (googleKey) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${googleKey}`;
      const resp = await fetch(url, { signal: AbortSignal.timeout(7000) });
      const data = await resp.json();
      if (data.status === 'OK' && data.results?.[0]) {
        const first = data.results[0];
        const componentOf = (type) =>
          first.address_components?.find((c) => c.types.includes(type))?.long_name;
        // Prefer the city/locality, but walk up the admin hierarchy so a typed
        // address always resolves to a usable city name.
        const cityComp =
          componentOf('locality') ||
          componentOf('postal_town') ||
          componentOf('administrative_area_level_3') ||
          componentOf('administrative_area_level_2');
        diag.geocode = 'OK';
        return {
          lat: first.geometry.location.lat,
          lng: first.geometry.location.lng,
          city: normalizeCity(cityComp || address),
          displayAddress: first.formatted_address,
        };
      }
      // Surface the exact Google rejection (REQUEST_DENIED, OVER_QUERY_LIMIT,
      // billing-not-enabled, bad key restriction...) instead of hiding it.
      diag.geocode = data.error_message ? `${data.status} — ${data.error_message}` : data.status;
    } catch (err) {
      diag.geocode = `request failed — ${err.name || err.message}`;
    }
  }

  const headers = {
    'User-Agent': 'FoodBridgeApp/1.0 (surplus-food-rescue)',
    Accept: 'application/json',
  };
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
    address
  )}&limit=1&addressdetails=1`;
  const resp = await fetch(url, { headers, signal: AbortSignal.timeout(7000) });
  if (!resp.ok) {
    throw new AppError('Unable to geocode that address right now.', 502);
  }
  const items = await resp.json();
  if (!items.length) {
    throw new AppError(`Could not find location "${address}". Try adding your city name.`, 404);
  }
  const item = items[0];
  const city = normalizeCity(
    item.address?.city ||
      item.address?.town ||
      item.address?.state_district ||
      item.address?.county ||
      item.name ||
      address
  );

  return {
    lat: Number(item.lat),
    lng: Number(item.lon),
    city,
    displayAddress: item.display_name,
  };
}

// Public Overpass mirrors, tried in order (fastest/most reliable first so a
// dead canonical instance doesn't stall the request). Some mirrors answer
// HTTP 200 with an HTML error page, so the body is validated as JSON below.
const OVERPASS_MIRRORS = [
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.osm.ch/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

async function fetchFromOverpass(lat, lng, radiusMeters) {
  // NGO-specific POI tags. We deliberately avoid `amenity=community_centre`
  // (in India that is dominated by marriage lawns/halls) and bare
  // `amenity=shelter` (mostly bus shelters) — both add noise, not NGOs.
  const query = `[out:json][timeout:25];(nwr["amenity"="social_facility"](around:${radiusMeters},${lat},${lng});nwr["social_facility"](around:${radiusMeters},${lat},${lng});nwr["office"~"ngo|charity|association|foundation"](around:${radiusMeters},${lat},${lng});nwr["shop"="charity"](around:${radiusMeters},${lat},${lng}););out center 100;`;

  for (const host of OVERPASS_MIRRORS) {
    try {
      const resp = await fetch(host, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'FoodBridgeApp/1.0 (surplus-food-rescue)',
          Accept: 'application/json',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(10000),
      });
      if (!resp.ok) continue;
      // A failing mirror can respond 200 with an HTML error page; only trust
      // responses whose body is actually JSON, so we don't report "0 NGOs".
      const text = await resp.text();
      if (!text.trim().startsWith('{')) continue;
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        continue;
      }
      const results = (data.elements || [])
        .map((el) => {
          const elLat = el.lat ?? el.center?.lat;
          const elLng = el.lon ?? el.center?.lon;
          const name = el.tags?.name || el.tags?.operator;
          if (!name || !elLat || !elLng) return null;
          const addrParts = [
            el.tags?.['addr:street'],
            el.tags?.['addr:suburb'],
            el.tags?.['addr:city'],
          ].filter(Boolean);
          const rawCategory =
            el.tags?.social_facility ||
            el.tags?.office ||
            el.tags?.shop ||
            el.tags?.amenity ||
            'NGO';
          return {
            id: `osm-${el.id}`,
            name,
            category: String(rawCategory).replace(/_/g, ' '),
            address: el.tags?.['addr:full'] || addrParts.join(', ') || 'Verified Map Location',
            phone: el.tags?.phone || el.tags?.['contact:phone'] || null,
            lat: elLat,
            lng: elLng,
            distanceKm: calcDistanceKm(lat, lng, elLat, elLng),
            source: 'OpenStreetMap Live',
          };
        })
        .filter(Boolean);
      if (results.length > 0) return results;
    } catch {
      // Try next mirror
    }
  }
  return [];
}

const NOMINATIM_HEADERS = {
  'User-Agent': 'FoodBridgeApp/1.0 (surplus-food-rescue)',
  Accept: 'application/json',
};

async function reverseGeocodeCity(lat, lng) {
  try {
    const resp = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      { headers: NOMINATIM_HEADERS, signal: AbortSignal.timeout(6000) }
    );
    if (!resp.ok) return '';
    const data = await resp.json();
    return normalizeCity(
      data.address?.city ||
        data.address?.town ||
        data.address?.state_district ||
        data.address?.county ||
        ''
    );
  } catch {
    return '';
  }
}

// Secondary fallback used only when Overpass returns nothing: Nominatim's
// keyword search is slow and sparse for Indian cities, so it is kept off the
// happy path to stay inside the serverless time budget.
async function fetchFromNominatimKeywords(lat, lng, city) {
  if (!city) return [];

  const keywords = ['food bank', 'charity', 'orphanage', 'old age home', 'ngo'];
  const collected = [];

  for (const kw of keywords) {
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
        `${kw} ${city}`
      )}&limit=5&addressdetails=1`;
      const srchResp = await fetch(url, { headers: NOMINATIM_HEADERS, signal: AbortSignal.timeout(6000) });
      if (!srchResp.ok) continue;
      const items = await srchResp.json();
      for (const item of items) {
        const elLat = Number(item.lat);
        const elLng = Number(item.lon);
        const name = item.name || item.display_name?.split(',')[0];
        if (!name || !Number.isFinite(elLat) || !Number.isFinite(elLng)) continue;
        if (item.category === 'highway' || /\broad\b|\bstreet\b|\blane\b/i.test(name)) continue;
        const dist = calcDistanceKm(lat, lng, elLat, elLng);
        if (dist > 40) continue;
        collected.push({
          id: `nom-${item.place_id}`,
          name,
          category: kw,
          address: item.display_name || city,
          phone: null,
          lat: elLat,
          lng: elLng,
          distanceKm: dist,
          source: 'OpenStreetMap Live',
        });
      }
      if (collected.length >= 10) break;
    } catch {
      // Continue with next keyword
    }
  }

  return collected;
}

const GOOGLE_NGO_KEYWORDS = 'NGO food bank charity shelter orphanage old age home';

const mapGooglePlace = (p, lat, lng) => {
  const pLat = p.geometry?.location?.lat ?? p.location?.latitude;
  const pLng = p.geometry?.location?.lng ?? p.location?.longitude;
  const name = p.displayName?.text || p.name;
  if (!name || !Number.isFinite(pLat) || !Number.isFinite(pLng)) return null;
  return {
    id: `gmaps-${p.place_id || p.name || `${pLat},${pLng}`}`,
    name,
    category: p.primaryTypeDisplayName?.text || 'NGO / Charity',
    address: p.vicinity || p.shortFormattedAddress || p.formatted_address || 'Nearby location',
    phone: p.internationalPhoneNumber || null,
    lat: pLat,
    lng: pLng,
    distanceKm: calcDistanceKm(lat, lng, pLat, pLng),
    rating: p.rating || null,
    source: 'Google Maps Places',
  };
};

const byDistance = (a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999);

// Current Places API (New) Text Search — required for Google Cloud projects
// created after Mar 2025, where the legacy Nearby Search endpoint is disabled.
// Returns null when the request fails (so the caller can try the legacy API).
async function googlePlacesNew(lat, lng, radiusMeters, key, cityHint, diag = {}) {
  try {
    const resp = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask':
          'places.name,places.displayName,places.formattedAddress,places.shortFormattedAddress,places.location,places.primaryTypeDisplayName,places.internationalPhoneNumber,places.rating',
      },
      body: JSON.stringify({
        textQuery: cityHint ? `${GOOGLE_NGO_KEYWORDS} in ${cityHint}` : GOOGLE_NGO_KEYWORDS,
        maxResultCount: 20,
        locationBias: {
          circle: {
            center: { latitude: lat, longitude: lng },
            radius: Math.min(Math.max(radiusMeters, 500), 50000),
          },
        },
      }),
      signal: AbortSignal.timeout(9000),
    });
    if (!resp.ok) {
      let detail = `HTTP ${resp.status}`;
      try {
        const err = await resp.json();
        detail = `${err.error?.status || `HTTP ${resp.status}`} — ${err.error?.message || ''}`.trim();
      } catch {
        // Body was not JSON; keep the status code only.
      }
      diag.places = detail;
      return null;
    }
    const data = await resp.json();
    if (!Array.isArray(data.places)) return [];
    diag.places = 'OK';
    return data.places.map((p) => mapGooglePlace(p, lat, lng)).filter(Boolean).sort(byDistance);
  } catch (err) {
    diag.places = `request failed — ${err.name || err.message}`;
    return null;
  }
}

// Legacy Nearby Search — only works for Google Cloud projects that still have
// the legacy Places API enabled.
async function googlePlacesLegacy(lat, lng, radiusMeters, key, diag = {}) {
  try {
    const url = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${lat},${lng}&radius=${radiusMeters}&keyword=${encodeURIComponent(GOOGLE_NGO_KEYWORDS)}&key=${key}`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(9000) });
    const data = await resp.json();
    if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
      diag.placesLegacy = data.error_message ? `${data.status} — ${data.error_message}` : data.status;
      return null;
    }
    return (data.results || []).map((p) => mapGooglePlace(p, lat, lng)).filter(Boolean).sort(byDistance);
  } catch (err) {
    diag.placesLegacy = `request failed — ${err.name || err.message}`;
    return null;
  }
}

async function fetchFromGooglePlaces(lat, lng, radiusMeters, key, cityHint, diag = {}) {
  const viaNew = await googlePlacesNew(lat, lng, radiusMeters, key, cityHint, diag);
  if (viaNew && viaNew.length) return viaNew;
  const viaLegacy = await googlePlacesLegacy(lat, lng, radiusMeters, key, diag);
  return viaLegacy || [];
}

export const getNearbyExternalNgos = asyncHandler(async (req, res) => {
  const googleKey = process.env.GOOGLE_MAPS_API_KEY;
  const addressQuery = (req.query.address || req.query.city || req.query.q || '').trim();
  const radiusMeters = Math.min(25000, Math.max(1000, Number(req.query.radius) || 12000));
  // Explains WHY the Google provider did or didn't answer, so a misconfigured
  // key shows up as a message instead of silently degrading to OpenStreetMap.
  const diag = {};

  let lat = req.query.lat !== undefined ? Number(req.query.lat) : NaN;
  let lng = req.query.lng !== undefined ? Number(req.query.lng) : NaN;
  let cityHint = '';
  let displayAddress = '';

  if ((!Number.isFinite(lat) || !Number.isFinite(lng)) && addressQuery) {
    const geocoded = await geocodeAddress(addressQuery, googleKey, diag);
    lat = geocoded.lat;
    lng = geocoded.lng;
    cityHint = geocoded.city;
    displayAddress = geocoded.displayAddress;
  }

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new AppError('Provide either valid lat & lng coordinates or a city/address.', 400);
  }

  const diagnostics = { googleConfigured: Boolean(googleKey), ...diag };

  // 1. Google Maps Places (primary provider when GOOGLE_MAPS_API_KEY is set).
  //    Uses the current Places API (New) and falls back to the legacy endpoint.
  if (googleKey) {
    const googlePlaces = await fetchFromGooglePlaces(lat, lng, radiusMeters, googleKey, cityHint, diag);
    if (googlePlaces.length > 0) {
      return res.json({
        places: googlePlaces.slice(0, 12),
        city: cityHint || addressQuery || null,
        resolvedLocation: { lat, lng, city: cityHint || addressQuery || null, address: displayAddress },
        provider: 'google_maps',
        diagnostics,
      });
    }
  }

  // 2. Free OpenStreetMap: Overpass POI search first (fast + accurate), and
  //    only reach for the slow Nominatim keyword search when it finds nothing.
  const overpassPlaces = await fetchFromOverpass(lat, lng, radiusMeters);
  const resolvedCity = cityHint || (await reverseGeocodeCity(lat, lng)) || '';
  const fallbackPlaces =
    overpassPlaces.length > 0 ? [] : await fetchFromNominatimKeywords(lat, lng, resolvedCity);

  const seen = new Set();
  const merged = [...overpassPlaces, ...fallbackPlaces]
    .filter((p) => {
      const key = p.name.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999))
    .slice(0, 12);

  res.json({
    places: merged,
    city: resolvedCity || null,
    resolvedLocation: {
      lat,
      lng,
      city: resolvedCity || null,
      address: displayAddress,
    },
    provider: 'openstreetmap',
    diagnostics,
  });
});

export const getOrganizationById = asyncHandler(async (req, res) => {
  const org = await Organization.findById(req.params.id);
  if (!org) throw new AppError('Organization not found.', 404);
  res.json({ organization: org });
});

export const verifyOrganization = asyncHandler(async (req, res) => {
  const { verificationStatus } = req.body;
  const org = await Organization.findByIdAndUpdate(
    req.params.id,
    {
      verificationStatus,
      verifiedBy: req.user._id,
      verifiedAt: new Date(),
    },
    { new: true, runValidators: true }
  );
  if (!org) throw new AppError('Organization not found.', 404);
  res.json({ organization: org });
});
