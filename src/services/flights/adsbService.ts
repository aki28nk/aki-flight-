import { getAirport, haversineKm } from '../../data/airports';
import { fetchJson } from '../http';
import { fetchLiveProxyJson } from '../liveApi';
import { airlineFromCallsign, inferRoute } from '../opensky/openSkyService';
import { normalizeBearing } from '../../utils/motion';
import type { FlightStatus, LiveFlight } from './types';

interface AdsbAircraft {
  hex?: string;
  flight?: string;
  r?: string;
  t?: string;
  alt_baro?: number | 'ground';
  alt_geom?: number;
  gs?: number;
  track?: number;
  true_heading?: number;
  lat?: number;
  lon?: number;
  seen_pos?: number;
}

interface AdsbResponse {
  ac?: AdsbAircraft[];
}

interface AdsbdbResponse {
  response?: {
    flightroute?: {
      callsign_iata?: string;
      airline?: { iata?: string; name?: string };
      origin?: { iata_code?: string; latitude?: number; longitude?: number };
      destination?: { iata_code?: string; latitude?: number; longitude?: number };
    };
  };
}

interface RouteInfo {
  origin: string;
  destination: string;
  originCoords?: { lat: number; lon: number };
  destCoords?: { lat: number; lon: number };
  airlineCode?: string;
  airlineName?: string;
  flightNumber?: string;
}

const CORS_PROXY = 'https://proxy.cors.dev/';
const ADSB_BASE = 'https://api.adsb.lol/v2';
const ROUTE_BASE = 'https://api.adsbdb.com/v0/callsign';

// adsb.lol caps radius at 250 NM per request. Regions cover India/Gulf, Europe and SE Asia.
const REGIONS: { lat: number; lon: number }[] = [
  { lat: 22, lon: 55 },
  { lat: 49, lon: 6 },
  { lat: 8, lon: 104 },
];

const routeCache = new Map<string, { info: RouteInfo | null; at: number }>();
const ROUTE_TTL_MS = 12 * 60 * 60 * 1000;

function compactCallsign(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

function formatFlightNumber(callsign: string, code: string): string {
  const digits = callsign.replace(/^[A-Z]+/, '');
  return digits ? `${code} ${digits}` : callsign;
}

async function fetchRegion(region: { lat: number; lon: number }): Promise<AdsbAircraft[]> {
  const path = `/lat/${region.lat}/lon/${region.lon}/dist/250`;
  // Prefer the self-hosted Vaanam proxy when configured; otherwise use a
  // keyless CORS bridge so the PWA / installed APK works with zero setup.
  const proxied = await fetchLiveProxyJson<AdsbResponse>('adsb', path, { timeoutMs: 9000 }).catch(() => null);
  if (proxied && Array.isArray(proxied.ac)) return proxied.ac;

  for (const url of [`${CORS_PROXY}${ADSB_BASE}${path}`, `${ADSB_BASE}${path}`]) {
    try {
      const data = await fetchJson<AdsbResponse>(url, { timeoutMs: 10000 });
      if (Array.isArray(data.ac)) return data.ac;
    } catch {
      // try next transport
    }
  }
  throw new Error('adsb.lol region unavailable');
}

async function fetchRoute(callsign: string): Promise<RouteInfo | null> {
  const cached = routeCache.get(callsign);
  if (cached && Date.now() - cached.at < (cached.info ? ROUTE_TTL_MS : 60 * 60 * 1000)) {
    return cached.info;
  }
  try {
    const data = await fetchJson<AdsbdbResponse>(`${ROUTE_BASE}/${encodeURIComponent(callsign)}`, { timeoutMs: 6000 });
    const fr = data.response?.flightroute;
    const origin = fr?.origin?.iata_code ?? '';
    const destination = fr?.destination?.iata_code ?? '';
    const info: RouteInfo | null = origin && destination
      ? {
          origin,
          destination,
          originCoords: typeof fr?.origin?.latitude === 'number' && typeof fr?.origin?.longitude === 'number'
            ? { lat: fr.origin.latitude, lon: fr.origin.longitude }
            : undefined,
          destCoords: typeof fr?.destination?.latitude === 'number' && typeof fr?.destination?.longitude === 'number'
            ? { lat: fr.destination.latitude, lon: fr.destination.longitude }
            : undefined,
          airlineCode: fr?.airline?.iata,
          airlineName: fr?.airline?.name,
          flightNumber: fr?.callsign_iata,
        }
      : null;
    routeCache.set(callsign, { info, at: Date.now() });
    return info;
  } catch {
    return null;
  }
}

export interface AdsbLiveResult {
  flights: LiveFlight[];
  provider: string;
  notice: string;
}

export async function fetchAdsbLiveFlights(nowMs = Date.now()): Promise<AdsbLiveResult> {
  const results = await Promise.allSettled(REGIONS.map(fetchRegion));
  const aircraft = new Map<string, AdsbAircraft>();
  let succeeded = 0;

  for (const result of results) {
    if (result.status !== 'fulfilled') continue;
    succeeded += 1;
    for (const ac of result.value) {
      const callsign = compactCallsign(ac.flight ?? '');
      if (!callsign || typeof ac.lat !== 'number' || typeof ac.lon !== 'number') continue;
      if (typeof ac.seen_pos === 'number' && ac.seen_pos > 120) continue;
      const existing = aircraft.get(callsign);
      if (!existing || (ac.seen_pos ?? 999) < (existing.seen_pos ?? 999)) aircraft.set(callsign, ac);
    }
  }

  if (succeeded === 0) throw new Error('ADS-B feed unavailable');

  // Resolve real origin/destination for airborne flights via ADSBDB callsign lookup.
  const candidates = Array.from(aircraft.entries());
  const callsignsToResolve = candidates
    .filter(([, ac]) => ac.alt_baro !== 'ground' && (ac.alt_baro ?? 0) > 5000)
    .slice(0, 24)
    .map(([callsign]) => callsign);
  await Promise.allSettled(callsignsToResolve.map((cs) => fetchRoute(cs)));

  let verifiedCount = 0;
  const flights: LiveFlight[] = candidates.map(([callsign, ac]) => {
    const route = routeCache.get(callsign)?.info ?? null;
    const airline = airlineFromCallsign(callsign);
    const airlineCode = route?.airlineCode || airline.code;
    const airlineName = route?.airlineName || airline.name;
    const altitudeFt = ac.alt_baro === 'ground'
      ? 0
      : Math.max(0, Math.round(Number(ac.alt_baro ?? ac.alt_geom ?? 0)));
    const speedKts = Math.max(0, Math.round(Number(ac.gs ?? 0)));
    const onGround = ac.alt_baro === 'ground' || altitudeFt < 500;
    const status: FlightStatus = onGround ? (altitudeFt < 100 ? 'landed' : 'scheduled') : 'enroute';
    const lat = ac.lat as number;
    const lon = ac.lon as number;
    const trackDeg = normalizeBearing(Number(ac.true_heading ?? ac.track ?? 0));

    let origin = route?.origin ?? '';
    let destination = route?.destination ?? '';
    let routeVerified = false;
    let progress = 0.5;
    let durationMin = 180;
    let etaSeconds = 0;

    if (route) {
      const o = getAirport(origin);
      const d = getAirport(destination);
      const oLat = o?.lat ?? route.originCoords?.lat;
      const oLon = o?.lon ?? route.originCoords?.lon;
      const dLat = d?.lat ?? route.destCoords?.lat;
      const dLon = d?.lon ?? route.destCoords?.lon;
      if (typeof oLat === 'number' && typeof oLon === 'number' && typeof dLat === 'number' && typeof dLon === 'number') {
        routeVerified = true;
        verifiedCount += 1;
        const totalKm = Math.max(1, haversineKm(oLat, oLon, dLat, dLon));
        const remainKm = haversineKm(lat, lon, dLat, dLon);
        progress = Math.min(0.99, Math.max(0.01, 1 - remainKm / totalKm));
        const speedKmH = Math.max(250, speedKts * 1.852);
        etaSeconds = onGround ? 0 : Math.round((remainKm / speedKmH) * 3600);
        durationMin = Math.max(30, Math.round(totalKm / (speedKmH / 60)));
      }
    }

    if (!routeVerified) {
      // No route database entry yet: infer a plausible direction-based route
      // and clearly mark it as unverified in the UI.
      const inferred = inferRoute(lat, lon, trackDeg);
      origin = inferred.origin;
      destination = inferred.destination;
      progress = 0.5;
      durationMin = Math.max(45, Math.min(900, Math.round(inferred.distanceKm / 13)));
      etaSeconds = onGround ? 0 : Math.round((1 - progress) * durationMin * 60);
    }

    return {
      id: callsign,
      airlineName,
      airlineCode,
      logo: airline.logo,
      flightNumber: route?.flightNumber || formatFlightNumber(callsign, airlineCode),
      callsign,
      origin,
      destination,
      aircraft: ac.t || 'ADS-B',
      altitudeFt,
      speedKts,
      progress,
      durationMin,
      etaSeconds,
      status,
      terminal: '—',
      gate: '—',
      departTime: '--:--',
      arriveTime: '--:--',
      sampledAt: nowMs,
      lat,
      lon,
      trackDeg,
      routeVerified,
    };
  });

  // Verified routes first, then by proximity to India/Gulf home region.
  flights.sort((a, b) => {
    const v = Number(Boolean(b.routeVerified)) - Number(Boolean(a.routeVerified));
    if (v !== 0) return v;
    const da = haversineKm(a.lat ?? 0, a.lon ?? 0, 22, 55);
    const db = haversineKm(b.lat ?? 0, b.lon ?? 0, 22, 55);
    return da - db;
  });

  return {
    flights: flights.slice(0, 70),
    provider: verifiedCount > 0 ? 'adsb.lol · ADSBDB (live)' : 'adsb.lol (live ADS-B)',
    notice: verifiedCount > 0
      ? `${verifiedCount} verified routes · live position, altitude & speed`
      : 'Live ADS-B positions · route database temporarily unavailable',
  };
}
