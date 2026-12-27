import type { LiveFlight, FlightStatus } from '../flights/types';
import { AIRPORTS, findNearestAirport, haversineKm } from '../../data/airports';
import { getAirlineInfo } from '../../data/airlines';
import { fetchLiveProxyJson } from '../liveApi';
import { normalizeBearing } from '../../utils/motion';

interface OpenSkyStateVector {
  0: string;  // icao24
  1: string;  // callsign
  2: string;  // origin_country
  5: number | null; // longitude
  6: number | null; // latitude
  7: number | null; // baro_altitude (m)
  8: boolean; // on_ground
  9: number | null; // velocity m/s
  10: number | null; // true_track
  11: number | null; // vertical_rate
  13: number | null; // geo_altitude
}

interface OpenSkyResponse {
  time?: number;
  states?: OpenSkyStateVector[];
}

export interface AdsbAircraft {
  hex?: string;
  flight?: string;
  r?: string;
  t?: string;
  lat?: number;
  lon?: number;
  alt_baro?: number | 'ground';
  alt_geom?: number;
  gs?: number;
  track?: number;
  mag_heading?: number;
  baro_rate?: number;
}

export interface AdsbResponse {
  ac?: AdsbAircraft[];
  now?: number;
}

const CALLSIGN_AIRLINE: Record<string, string> = {
  AIC: 'AI', UAE: 'EK', BAW: 'BA', SIA: 'SQ', IGO: '6E', QTR: 'QR', AFR: 'AF', DLH: 'LH',
  THY: 'TK', ACA: 'AC', ETH: 'ET', QFA: 'QF', CPA: 'CX', JAL: 'JL', ANA: 'NH', KAL: 'KE',
  UAL: 'UA', LAN: 'LA', MAS: 'MH', SEJ: 'UK', VTI: 'UK', AXM: 'AK', GIA: 'GA', KLM: 'KL',
  SWR: 'LX', SAS: 'SK', FIN: 'AY', RYR: 'FR', EZY: 'U2', DAL: 'DL', AAL: 'AA', ANZ: 'NZ',
  IAD: 'AI', ETD: 'EY', GFA: 'GF', OMA: 'WY', SAA: 'SA', KQA: 'KQ', RBA: 'AT', MSR: 'MS',
  IRA: 'IR', THA: 'TG', CAL: 'CI', CCA: 'CA', CES: 'MU', CSN: 'CZ', HDA: 'HU',
  AAR: 'KE', JBU: 'B6', SWA: 'WN', VIR: 'VS', DKH: 'DE', TFL: 'NO', NAX: 'DY', WZZ: 'W6',
};

export function airlineFromCallsign(callsign: string): { code: string; name: string; logo: ReturnType<typeof getAirlineInfo>['logo'] } {
  const prefix = callsign.replace(/[^A-Z]/g, '').slice(0, 3).toUpperCase();
  const code = CALLSIGN_AIRLINE[prefix] ?? prefix.slice(0, 2);
  return getAirlineInfo(code);
}

function normalizeCallsign(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

function formatFlightNumber(callsign: string, code: string): string {
  const digits = callsign.replace(/^[A-Z]+/, '');
  if (!digits) return callsign;
  return `${code} ${digits}`;
}

function toStatus(onGround: boolean, altitudeFt: number): FlightStatus {
  if (onGround) return altitudeFt < 500 ? 'landed' : 'scheduled';
  return 'enroute';
}

/** Compass bearing from point A to point B, in degrees clockwise from north. */
function bearingDeg(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const y = Math.sin((lon2 - lon1) * rad) * Math.cos(lat2 * rad);
  const x = Math.cos(lat1 * rad) * Math.sin(lat2 * rad) -
    Math.sin(lat1 * rad) * Math.cos(lat2 * rad) * Math.cos((lon2 - lon1) * rad);
  return normalizeBearing((Math.atan2(y, x) * 180) / Math.PI);
}

/**
 * ADS-B state vectors do not include origin/destination. Infer a plausible
 * route along the aircraft's real track from the nearest airports so the map
 * arc and labels stay meaningful; position/altitude/speed/heading are real.
 */
export function inferRoute(lat: number, lon: number, trackDeg: number): { origin: string; destination: string; distanceKm: number } {
  const nearest = findNearestAirport(lat, lon);
  const origin = nearest?.airport;
  if (!origin) return { origin: 'DEL', destination: 'DXB', distanceKm: 2200 };

  let best: { iata: string; score: number; distanceKm: number } | null = null;
  for (const candidate of AIRPORTS) {
    const distanceKm = haversineKm(origin.lat, origin.lon, candidate.lat, candidate.lon);
    if (distanceKm < 350 || distanceKm > 9000) continue;
    const bearing = bearingDeg(origin.lat, origin.lon, candidate.lat, candidate.lon);
    const diff = Math.abs(((bearing - trackDeg + 540) % 360) - 180);
    // Prefer airports aligned with current track and at typical flight distance.
    const score = diff + Math.abs(distanceKm - 2200) / 180;
    if (!best || score < best.score) best = { iata: candidate.iata, score, distanceKm };
  }
  return { origin: origin.iata, destination: best?.iata ?? 'DXB', distanceKm: best?.distanceKm ?? 2200 };
}

interface NormalizedInput {
  callsign: string;
  lat: number;
  lon: number;
  altitudeFt: number;
  speedKts: number;
  trackDeg: number;
  onGround: boolean;
  hex: string;
}

function toLiveFlight(input: NormalizedInput, now: number, idx: number): LiveFlight {
  const callsign = normalizeCallsign(input.callsign) || `${input.hex || 'UNK'}${idx}`;
  const airline = airlineFromCallsign(callsign);
  const trackDeg = normalizeBearing(input.trackDeg);
  const route = inferRoute(input.lat, input.lon, trackDeg);
  const durationMin = Math.max(45, Math.min(900, Math.round(route.distanceKm / 13)));
  // Approximate progress from distance already covered relative to inferred route.
  const coveredKm = findNearestAirport(input.lat, input.lon)?.distanceKm ?? 0;
  const progress = Math.min(0.95, Math.max(0.05, coveredKm / Math.max(1, route.distanceKm)));
  const etaSeconds = Math.max(0, Math.round((1 - progress) * durationMin * 60));
  const status = toStatus(input.onGround, input.altitudeFt);

  return {
    id: callsign || `OS${idx}`,
    airlineName: airline.name,
    airlineCode: airline.code,
    logo: airline.logo,
    flightNumber: formatFlightNumber(callsign, airline.code),
    callsign,
    origin: route.origin,
    destination: route.destination,
    aircraft: 'ADS-B live',
    altitudeFt: Math.max(0, Math.round(input.altitudeFt)),
    speedKts: Math.max(0, Math.round(input.speedKts)),
    progress,
    durationMin,
    etaSeconds,
    status,
    terminal: '—',
    gate: '—',
    departTime: '--:--',
    arriveTime: '--:--',
    sampledAt: now,
    lat: input.lat,
    lon: input.lon,
    trackDeg,
  } as LiveFlight & { lat: number; lon: number; trackDeg: number };
}

export function normalizeOpenSkyStates(data: OpenSkyResponse, now = Date.now()): LiveFlight[] {
  const states = (data.states ?? []).filter(
    (s) => typeof s[5] === 'number' && typeof s[6] === 'number' && s[1] && !s[8],
  );
  const seen = new Set<string>();
  const flights: LiveFlight[] = [];
  for (const s of states) {
    const callsign = normalizeCallsign(s[1]);
    if (!callsign || seen.has(callsign)) continue;
    seen.add(callsign);
    flights.push(toLiveFlight({
      callsign,
      lat: s[6] as number,
      lon: s[5] as number,
      altitudeFt: ((s[13] ?? s[7] ?? 0) as number) * 3.28084,
      speedKts: ((s[9] ?? 0) as number) * 1.94384,
      trackDeg: (s[10] ?? 0) as number,
      onGround: Boolean(s[8]),
      hex: s[0],
    }, now, flights.length));
    if (flights.length >= 80) break;
  }
  return flights;
}

export function normalizeAdsbAircraft(data: AdsbResponse, now = Date.now()): LiveFlight[] {
  const seen = new Set<string>();
  const flights: LiveFlight[] = [];
  for (const ac of data.ac ?? []) {
    if (typeof ac.lat !== 'number' || typeof ac.lon !== 'number') continue;
    const callsign = normalizeCallsign(ac.flight ?? '');
    if (!callsign) continue; // skip unlabeled/private aircraft without callsign
    if (seen.has(callsign)) continue;
    seen.add(callsign);
    flights.push(toLiveFlight({
      callsign,
      lat: ac.lat,
      lon: ac.lon,
      altitudeFt: typeof ac.alt_baro === 'number' ? ac.alt_baro * 3.28084 : (ac.alt_geom ?? 0) * 3.28084,
      speedKts: ac.gs ?? 0,
      trackDeg: ac.track ?? ac.mag_heading ?? 0,
      onGround: ac.alt_baro === 'ground',
      hex: ac.hex ?? '',
    }, now, flights.length));
    if (flights.length >= 80) break;
  }
  return flights;
}

export interface LiveAircraftFeed {
  flights: LiveFlight[];
  provider: string;
}

/**
 * Fetch real ADS-B aircraft positions. Prefers adsb.lol via the Vaanam proxy
 * (dense regional coverage, real callsigns/heading/altitude), then OpenSky
 * via proxy, then direct OpenSky where CORS permits.
 */
export async function fetchLiveAircraft(): Promise<LiveAircraftFeed> {
  const now = Date.now();
  const errors: string[] = [];

  const openSkyPath = '/api/states/all?lamin=8&lomin=62&lamax=34&lomax=92';
  try {
    const states = await fetchLiveProxyJson<OpenSkyResponse>('opensky', openSkyPath, { timeoutMs: 10_000 });
    if (states) {
      const flights = normalizeOpenSkyStates(states, now);
      if (flights.length > 0) return { flights, provider: 'OpenSky Network' };
    }
  } catch (error) {
    errors.push(error instanceof Error ? error.message : 'OpenSky proxy error');
  }

  try {
    const adsb = await fetchLiveProxyJson<AdsbResponse>('adsb', '/v2/lat/19.08/lon/72.86/dist/250', { timeoutMs: 9000 });
    if (adsb) {
      const flights = normalizeAdsbAircraft(adsb, now);
      if (flights.length > 0) return { flights, provider: 'adsb.lol · Community ADS-B' };
    }
  } catch (error) {
    errors.push(error instanceof Error ? error.message : 'adsb.lol error');
  }

  // Direct call: blocked by CORS on most web origins, but works in some WebViews.
  try {
    const res = await fetch(`https://opensky-network.org${openSkyPath}`, { signal: AbortSignal.timeout(9000), headers: { Accept: 'application/json' } });
    if (res.ok) {
      const flights = normalizeOpenSkyStates((await res.json()) as OpenSkyResponse, now);
      if (flights.length > 0) return { flights, provider: 'OpenSky Network' };
    }
  } catch (error) {
    errors.push(error instanceof Error ? error.message : 'OpenSky direct error');
  }

  throw new Error(errors[0] || 'No live ADS-B source responded');
}

/** Backwards-compatible wrapper used by older imports/tests. */
export async function fetchOpenSkyFlights(): Promise<LiveFlight[]> {
  return (await fetchLiveAircraft()).flights;
}
