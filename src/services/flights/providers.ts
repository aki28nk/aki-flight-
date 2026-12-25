import { appConfig, providerUrl } from '../config';
import { asArray, asNumber, asRecord, asString, fetchJson } from '../http';
import type { FlightAdapter, FlightLookup, FlightStatus, LiveFlightPatch } from './types';

function compactFlightNumber(flightNumber: string): string {
  return flightNumber.replace(/\s+/g, '').toUpperCase();
}

function timeFromDateLike(value: string): string | undefined {
  if (!value) return undefined;
  const match = value.match(/T(\d{2}:\d{2})/);
  if (match) return match[1];
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return `${String(date.getUTCHours()).padStart(2, '0')}:${String(date.getUTCMinutes()).padStart(2, '0')}`;
}

function normalizeStatus(raw: string): FlightStatus | undefined {
  const value = raw.toLowerCase();
  if (value.includes('delay') || value.includes('late')) return 'delayed';
  if (value.includes('land') || value.includes('arrived')) return 'landed';
  if (value.includes('scheduled') || value.includes('booked')) return 'scheduled';
  if (value.includes('en route') || value.includes('enroute') || value.includes('active') || value.includes('departed')) return 'enroute';
  return undefined;
}

function progressFromTimes(depIso: string, arrIso: string, now = Date.now()): number | undefined {
  const dep = new Date(depIso).getTime();
  const arr = new Date(arrIso).getTime();
  if (!Number.isFinite(dep) || !Number.isFinite(arr) || arr <= dep) return undefined;
  return Math.min(0.999, Math.max(0, (now - dep) / (arr - dep)));
}

/* ─────────────────────────── AeroDataBox (RapidAPI) ─────────────────────────── */

async function fetchAeroDataBox(flight: FlightLookup, isoDate: string): Promise<LiveFlightPatch | null> {
  const { apiKey, apiHost } = appConfig.flights.aerodatabox;
  if (!apiKey) throw new Error('AeroDataBox API key missing');

  const compact = compactFlightNumber(flight.flightNumber);
  const url = providerUrl(
    'aerodatabox',
    `https://${apiHost}/flights/number/${encodeURIComponent(compact)}?date=${encodeURIComponent(isoDate)}&withAircraftImage=false&withLocation=true&dateLocalRole=Both`,
  );
  const response = await fetchJson<unknown>(url, {
    headers: {
      'X-RapidAPI-Key': apiKey,
      'X-RapidAPI-Host': apiHost,
    },
  });

  const list = Array.isArray(response) ? response : asArray(asRecord(response).flights);
  const first = asRecord(list[0]);
  if (Object.keys(first).length === 0) return null;

  const departure = asRecord(first.departure);
  const arrival = asRecord(first.arrival);
  const depScheduled = asRecord(departure.scheduledTime);
  const arrScheduled = asRecord(arrival.scheduledTime);
  const depActual = asRecord(departure.actualTime);
  const depUtc = asString(depScheduled.utc) || asString(depActual.utc);
  const arrUtc = asString(arrScheduled.utc);
  const rawStatus = typeof first.status === 'string' ? first.status : asString(asRecord(first.status).text ?? first.status);
  const status = normalizeStatus(rawStatus);
  const progress = progressFromTimes(depUtc, arrUtc);

  const terminal = asString(arrival.terminal ?? departure.terminal) || undefined;
  const gate = asString(arrival.gate ?? departure.gate) || undefined;
  const delayMin = Math.max(0, Math.round(asNumber(asRecord(first.departure).delay, 0) / 60)) || undefined;

  const patch: LiveFlightPatch = {
    flightNumber: flight.flightNumber,
    origin: asString(asRecord(departure.airport).iata) || undefined,
    destination: asString(asRecord(arrival.airport).iata) || undefined,
    aircraft: asString(asRecord(first.aircraft).model) || undefined,
    status,
    delayMin,
    progress,
    terminal,
    gate,
    departTime: timeFromDateLike(asString(depScheduled.local) || asString(depActual.local)),
    arriveTime: timeFromDateLike(asString(arrScheduled.local)),
    etaSeconds: progress !== undefined && arrUtc ? Math.max(0, Math.round((new Date(arrUtc).getTime() - Date.now()) / 1000)) : undefined,
  };
  return patch;
}

/* ─────────────────────────── FlightAware AeroAPI ─────────────────────────── */

async function fetchFlightAware(flight: FlightLookup): Promise<LiveFlightPatch | null> {
  const apiKey = appConfig.flights.flightaware.apiKey;
  if (!apiKey) throw new Error('FlightAware API key missing');

  const ident = flight.callsign || compactFlightNumber(flight.flightNumber);
  const url = providerUrl('flightaware', `https://aeroapi.flightaware.com/aeroapi/flights/${encodeURIComponent(ident)}`);
  const response = await fetchJson<Record<string, unknown>>(url, {
    headers: { 'x-apikey': apiKey },
  });

  const first = asRecord(asArray(response.flights)[0]);
  if (Object.keys(first).length === 0) return null;

  const progressPercent = asNumber(first.progress_percent, Number.NaN);
  const altitude = asNumber(first.filed_altitude ?? asNumber(first.last_position_altitude, 0), 0);
  const speed = asNumber(first.groundspeed, 0);
  const delayMin = Math.round(asNumber(first.departure_delay, 0) / 60) || undefined;
  const depTime = asString(first.actual_off) || asString(first.estimated_off) || asString(first.scheduled_off);
  const arrTime = asString(first.estimated_on) || asString(first.scheduled_on);
  const originRecord = asRecord(first.origin ?? first.departure);
  const destinationRecord = asRecord(first.destination ?? first.arrival);
  const originCode = asString(originRecord.code_iata) || asString(originRecord.code);
  const destCode = asString(destinationRecord.code_iata) || asString(destinationRecord.code);

  return {
    flightNumber: flight.flightNumber,
    origin: originCode.slice(0, 3) || undefined,
    destination: destCode.slice(0, 3) || undefined,
    aircraft: asString(first.aircraft_type) || asString(asRecord(first.aircraft).type) || undefined,
    altitudeFt: altitude > 0 ? altitude : undefined,
    speedKts: speed > 0 ? speed : undefined,
    progress: Number.isFinite(progressPercent) ? Math.min(0.999, Math.max(0, progressPercent / 100)) : undefined,
    status: normalizeStatus(asString(first.status)),
    delayMin: delayMin && delayMin > 0 ? delayMin : undefined,
    terminal: asString(first.terminal_destination ?? first.terminal_origin) || undefined,
    gate: asString(first.gate_destination ?? first.gate_origin) || undefined,
    departTime: timeFromDateLike(depTime),
    arriveTime: timeFromDateLike(arrTime),
  };
}

/* ─────────────────────────── Aviationstack ─────────────────────────── */

async function fetchAviationstack(flight: FlightLookup): Promise<LiveFlightPatch | null> {
  const apiKey = appConfig.flights.aviationstack.apiKey;
  if (!apiKey) throw new Error('Aviationstack API key missing');

  const compact = compactFlightNumber(flight.flightNumber);
  const url = providerUrl(
    'aviationstack',
    `https://api.aviationstack.com/v1/flights?access_key=${encodeURIComponent(apiKey)}&flight_iata=${encodeURIComponent(compact)}`,
  );
  const response = await fetchJson<Record<string, unknown>>(url);
  const first = asRecord(asArray(response.data)[0]);
  if (Object.keys(first).length === 0) throw new Error('Aviationstack returned no flight');

  const departure = asRecord(first.departure);
  const arrival = asRecord(first.arrival);
  const live = asRecord(first.live);
  const altitudeMeters = asNumber(live.altitude, 0);
  const speedKmh = asNumber(live.speed_horizontal, 0);
  const delayMin = Math.max(0, Math.round(asNumber(departure.delay, 0))) || Math.max(0, Math.round(asNumber(arrival.delay, 0))) || undefined;

  return {
    flightNumber: flight.flightNumber,
    origin: asString(departure.iata) || undefined,
    destination: asString(arrival.iata) || undefined,
    aircraft: asString(asRecord(first.aircraft).iata) || undefined,
    altitudeFt: altitudeMeters > 0 ? Math.round(altitudeMeters * 3.28084) : undefined,
    speedKts: speedKmh > 0 ? Math.round(speedKmh * 0.539957) : undefined,
    status: normalizeStatus(asString(first.flight_status)),
    delayMin: delayMin && delayMin > 0 ? delayMin : undefined,
    terminal: asString(arrival.terminal ?? departure.terminal) || undefined,
    gate: asString(arrival.gate ?? departure.gate) || undefined,
    departTime: timeFromDateLike(asString(departure.scheduled)),
    arriveTime: timeFromDateLike(asString(arrival.scheduled)),
    etaSeconds: Math.max(0, Math.round(asNumber(arrival.remaining, Number.NaN))) || undefined,
  };
}

export function createFlightAdapter(provider: string): FlightAdapter | null {
  switch (provider) {
    case 'aerodatabox':
      return { id: 'aerodatabox', fetchFlight: fetchAeroDataBox };
    case 'flightaware':
      return { id: 'flightaware', fetchFlight: (flight) => fetchFlightAware(flight) };
    case 'aviationstack':
      return { id: 'aviationstack', fetchFlight: (flight) => fetchAviationstack(flight) };
    default:
      return null;
  }
}
