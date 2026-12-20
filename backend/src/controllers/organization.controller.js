import { Organization } from '../models/Organization.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const toRad = (deg) => (deg * Math.PI) / 180;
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

async function geocodeAddress(address, googleKey) {
  if (googleKey) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${googleKey}`;
      const resp = await fetch(url, { signal: AbortSignal.timeout(7000) });
      const data = await resp.json();
      if (data.status === 'OK' && data.results?.[0]) {
        const first = data.results[0];
        const cityComp = first.address_components?.find((c) => c.types.includes('locality'));
        return {
          lat: first.geometry.location.lat,
          lng: first.geometry.location.lng,
          city: cityComp?.long_name || address,
          displayAddress: first.formatted_address,
        };
      }
    } catch {
      // Fall through to Nominatim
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
  const city =
    item.address?.city ||
    item.address?.town ||
    item.address?.state_district ||
    item.address?.county ||
    item.name ||
    address;

  return {
    lat: Number(item.lat),
    lng: Number(item.lon),
    city,
    displayAddress: item.display_name,
  };
}

async function fetchFromOverpass(lat, lng, radiusMeters) {
  const query = `[out:json][timeout:10];(node["office"="ngo"](around:${radiusMeters},${lat},${lng});way["office"="ngo"](around:${radiusMeters},${lat},${lng});node["office"="charity"](around:${radiusMeters},${lat},${lng});node["amenity"="social_facility"](around:${radiusMeters},${lat},${lng});way["amenity"="social_facility"](around:${radiusMeters},${lat},${lng}););out center 20;`;
  const mirrors = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];

  for (const host of mirrors) {
    try {
      const resp = await fetch(host, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'FoodBridgeApp/1.0 (surplus-food-rescue)',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(7000),
      });
      if (!resp.ok) continue;
      const data = await resp.json();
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
          return {
            id: `osm-${el.id}`,
            name,
            category: el.tags?.office || el.tags?.social_facility || el.tags?.amenity || 'NGO',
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

async function fetchFromNominatim(lat, lng, cityHint = '') {
  const headers = {
    'User-Agent': 'FoodBridgeApp/1.0 (surplus-food-rescue)',
    Accept: 'application/json',
  };

  let city = cityHint;
  if (!city) {
    try {
      const revResp = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
        { headers, signal: AbortSignal.timeout(6000) }
      );
      if (revResp.ok) {
        const revData = await revResp.json();
        city =
          revData.address?.city ||
          revData.address?.town ||
          revData.address?.state_district ||
          revData.address?.county ||
          '';
      }
    } catch {
      return { city: '', places: [] };
    }
  }

  if (!city) return { city: '', places: [] };

  const keywords = ['food bank', 'charity', 'orphanage', 'old age home', 'ngo'];
  const collected = [];

  for (const kw of keywords) {
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
        `${kw} ${city}`
      )}&limit=5&addressdetails=1`;
      const srchResp = await fetch(url, { headers, signal: AbortSignal.timeout(6000) });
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

  return { city, places: collected };
}

export const getNearbyExternalNgos = asyncHandler(async (req, res) => {
  const googleKey = process.env.GOOGLE_MAPS_API_KEY;
  const addressQuery = (req.query.address || req.query.city || req.query.q || '').trim();
  const radiusMeters = Math.min(25000, Math.max(1000, Number(req.query.radius) || 12000));

  let lat = req.query.lat !== undefined ? Number(req.query.lat) : NaN;
  let lng = req.query.lng !== undefined ? Number(req.query.lng) : NaN;
  let cityHint = '';
  let displayAddress = '';

  if ((!Number.isFinite(lat) || !Number.isFinite(lng)) && addressQuery) {
    const geocoded = await geocodeAddress(addressQuery, googleKey);
    lat = geocoded.lat;
    lng = geocoded.lng;
    cityHint = geocoded.city;
    displayAddress = geocoded.displayAddress;
  }

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new AppError('Provide either valid lat & lng coordinates or a city/address.', 400);
  }

  // 1. Google Maps Places API (when GOOGLE_MAPS_API_KEY is configured in backend/.env)
  if (googleKey) {
    try {
      const url = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${lat},${lng}&radius=${radiusMeters}&keyword=NGO%20food%20bank%20charity%20shelter&key=${googleKey}`;
      const resp = await fetch(url, { signal: AbortSignal.timeout(8000) });
      const data = await resp.json();
      if (data.status === 'OK' || data.status === 'ZERO_RESULTS') {
        const places = (data.results || [])
          .slice(0, 12)
          .map((p) => ({
            id: p.place_id,
            name: p.name,
            category: 'NGO / Charity',
            address: p.vicinity || p.formatted_address || 'Nearby location',
            lat: p.geometry?.location?.lat,
            lng: p.geometry?.location?.lng,
            distanceKm:
              p.geometry?.location?.lat && p.geometry?.location?.lng
                ? calcDistanceKm(lat, lng, p.geometry.location.lat, p.geometry.location.lng)
                : null,
            rating: p.rating || null,
            source: 'Google Maps Places',
          }))
          .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
        return res.json({
          places,
          city: cityHint || addressQuery || null,
          resolvedLocation: { lat, lng, city: cityHint || addressQuery || null, address: displayAddress },
          provider: 'google_maps',
        });
      }
    } catch {
      // Fall through to free OpenStreetMap providers
    }
  }

  // 2. Free OpenStreetMap Overpass API + Nominatim Search fallback
  const [overpassPlaces, nominatimResult] = await Promise.all([
    fetchFromOverpass(lat, lng, radiusMeters),
    fetchFromNominatim(lat, lng, cityHint),
  ]);

  const seen = new Set();
  const merged = [...overpassPlaces, ...nominatimResult.places]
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
    city: nominatimResult.city || cityHint || null,
    resolvedLocation: {
      lat,
      lng,
      city: nominatimResult.city || cityHint || null,
      address: displayAddress,
    },
    provider: 'openstreetmap',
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
