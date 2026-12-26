import type { LiveFlight, FlightStatus } from '../flights/types';
import { getAirport } from '../../data/airports';
import { getAirlineInfo } from '../../data/airlines';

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

const CALLSIGN_AIRLINE: Record<string, string> = {
  AIC: 'AI', UAE: 'EK', BAW: 'BA', SIA: 'SQ', IGO: '6E', QTR: 'QR', AFR: 'AF', DLH: 'LH',
  THY: 'TK', ACA: 'AC', ETH: 'ET', QFA: 'QF', CPA: 'CX', JAL: 'JL', ANA: 'NH', KAL: 'KE',
  UAL: 'UA', LAN: 'LA', MAS: 'MH', SEJ: 'UK', VTI: 'UK', AXM: 'AK', GIA: 'GA', KLM: 'KL',
  SWR: 'LX', SAS: 'SK', FIN: 'AY', RYR: 'FR', EZY: 'U2', DAL: 'DL', AAL: 'AA', ANZ: 'NZ',
};

function airlineFromCallsign(callsign: string): { code: string; name: string; logo: ReturnType<typeof getAirlineInfo>['logo'] } {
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


function pickRoute(lat: number, lon: number): { origin: string; destination: string } {
  // nearest two airports heuristic from a tiny list
  const candidates = ['MAA','DEL','BOM','BLR','DXB','DOH','SIN','LHR','CDG','FRA','JFK','LAX','SFO','SYD','HND'];
  const scored = candidates.map((code) => {
    const a = getAirport(code);
    if (!a) return { code, d: Infinity };
    const d = (a.lat - lat) ** 2 + (a.lon - lon) ** 2;
    return { code, d };
  }).sort((a,b)=>a.d-b.d);
  return { origin: scored[0]?.code ?? 'DEL', destination: scored[1]?.code ?? 'DXB' };
}

export async function fetchOpenSkyFlights(): Promise<LiveFlight[]> {
  // Fetch a broad box covering most busy airspace (avoids auth; anonymous is rate-limited but fine for 1 call)
  const url = 'https://opensky-network.org/api/states/all?lamin=-45&lomin=-20&lamax=65&lomax=150';
  const res = await fetch(url, { signal: AbortSignal.timeout(12000), headers: { 'accept': 'application/json' } });
  if (!res.ok) throw new Error(`OpenSky ${res.status}`);
  const data = (await res.json()) as OpenSkyResponse;
  const states = (data.states ?? []).filter((s) => s[5] != null && s[6] != null && s[1]);
  const now = Date.now();

  // sample to keep UI smooth
  const sampled = states.slice(0, 60);
  return sampled.map((s, idx) => {
    const callsign = normalizeCallsign(s[1] || `UNK${idx}`);
    const airline = airlineFromCallsign(callsign);
    const lat = s[6] as number;
    const lon = s[5] as number;
    const altitudeM = (s[13] ?? s[7] ?? 0) as number;
    const altitudeFt = Math.max(0, Math.round(altitudeM * 3.28084));
    const speedKts = Math.max(0, Math.round(((s[9] ?? 0) as number) * 1.94384));
    const onGround = Boolean(s[8]);
    const route = pickRoute(lat, lon);
    const status = toStatus(onGround, altitudeFt);
    const progress = Math.min(0.95, Math.max(0.05, ((lat + 90) / 180) * 0.6 + ((lon + 180) / 360) * 0.4));
    const durationMin = 180;
    const etaSeconds = Math.max(0, Math.round((1 - progress) * durationMin * 60));

    return {
      id: callsign || `OS${idx}`,
      airlineName: airline.name,
      airlineCode: airline.code,
      logo: airline.logo,
      flightNumber: formatFlightNumber(callsign, airline.code),
      callsign,
      origin: route.origin,
      destination: route.destination,
      aircraft: 'Live traffic',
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
      sampledAt: now,
      // extra live coords
      lat,
      lon,
      trackDeg: (s[10] ?? 0) as number,
    } as LiveFlight & { lat: number; lon: number; trackDeg: number };
  });
}
