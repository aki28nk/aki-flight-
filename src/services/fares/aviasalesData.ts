import { getAirlineInfo } from '../../data/airlines';
import { appConfig } from '../config';
import { fetchJson } from '../http';
import { fetchLiveProxyJson } from '../liveApi';
import { addDays, startOfDay, toISODate } from '../../utils/dates';
import type { AirlineOffer, FareRequest, LiveFareResult } from './types';

/**
 * Travelpayouts / Aviasales Flight Data API — real recently observed economy
 * fares (cached ~7 days by Aviasales), with no per-user API key required.
 * Through `server/index.mjs` the affiliate token stays server-side and CORS is
 * added. When configured with your own VITE_TRAVELPAYOUTS_TOKEN it can also be
 * called directly where CORS allows.
 */
export interface ObservedPriceRow {
  depart_date?: string;
  departure_at?: string;
  date?: string;
  price?: number;
  value?: number;
  airline?: string;
  flight_number?: string | number;
  transfers?: number;
  duration?: number;
  duration_to?: number;
  origin_airport?: string;
  destination_airport?: string;
  return_at?: string;
  found_at?: string;
  actual?: boolean;
  trip_class?: number;
}

export interface ObservedFare {
  date: string;
  price: number;
  airlineCode: string;
  flightNumber: string;
  departTime: string;
  arriveTime: string;
  arriveDayOffset: number;
  durationMin: number;
  stops: number;
  departIso: string;
  knownAirline: boolean;
}

function parseDepart(row: ObservedPriceRow): { date: string; time: string; iso: string } | null {
  const raw = row.departure_at || row.depart_date || row.date || '';
  if (!/^\d{4}-\d{2}-\d{2}/.test(raw)) return null;
  return { date: raw.slice(0, 10), time: raw.length >= 16 ? raw.slice(11, 16) : '00:00', iso: raw };
}

function toObserved(row: ObservedPriceRow): ObservedFare | null {
  const depart = parseDepart(row);
  const price = Math.round((row.price ?? row.value ?? 0) / 100) * 100;
  if (!depart || price <= 0) return null;
  if (row.trip_class !== undefined && row.trip_class !== 0) return null;

  const rawAirline = (row.airline || '').toUpperCase().slice(0, 2);
  const knownAirline = /^[A-Z]{2}$/.test(rawAirline);
  const airline = getAirlineInfo(rawAirline || 'XX');
  const digits = String(row.flight_number || '').replace(/\D/g, '');
  const durationMin = Math.max(30, Math.round(row.duration_to ?? row.duration ?? 600));
  const [hh, mm] = depart.time.split(':').map(Number);
  const arrivalMins = (hh || 0) * 60 + (mm || 0) + durationMin;
  const arriveDayOffset = Math.max(0, Math.floor(arrivalMins / 1440));
  const arriveMins = arrivalMins % 1440;

  return {
    date: depart.date,
    price,
    airlineCode: airline.code,
    flightNumber: digits ? `${airline.code} ${digits}` : `${airline.code} 000`,
    departTime: depart.time,
    arriveTime: `${String(Math.floor(arriveMins / 60)).padStart(2, '0')}:${String(arriveMins % 60).padStart(2, '0')}`,
    arriveDayOffset,
    durationMin,
    stops: Math.max(0, Math.round(row.transfers ?? 0)),
    departIso: depart.iso,
    knownAirline,
  };
}

export function normalizeObservedRows(rows: ObservedPriceRow[]): ObservedFare[] {
  const seen = new Set<string>();
  const result: ObservedFare[] = [];
  for (const row of rows) {
    const observed = toObserved(row);
    if (!observed) continue;
    const key = `${observed.date}|${observed.flightNumber}|${observed.price}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(observed);
  }
  return result.sort((a, b) => a.price - b.price);
}

export function observedToOffers(observed: ObservedFare[], request: FareRequest): AirlineOffer[] {
  const dateDiff = (date: string) => Math.abs(new Date(`${date}T12:00:00`).getTime() - new Date(`${request.departDate}T12:00:00`).getTime()) / 86_400_000;
  const withAirline = observed.filter((item) => item.knownAirline);
  const candidates = withAirline.length >= 3 ? withAirline : observed;
  return candidates
    .slice()
    .sort((a, b) => dateDiff(a.date) - dateDiff(b.date) || a.price - b.price)
    .slice(0, 8)
    .map((item, index) => {
      const info = getAirlineInfo(item.airlineCode);
      return {
        id: `${request.origin}-${request.destination}-obs-${item.date}-${item.flightNumber.replace(/\s+/g, '')}-${index}`,
        airlineCode: info.code,
        airlineName: info.name,
        logo: info.logo,
        flightNumber: item.flightNumber,
        origin: request.origin,
        destination: request.destination,
        stops: item.stops,
        durationMin: item.durationMin,
        departTime: item.departTime,
        arriveTime: item.arriveTime,
        arriveDayOffset: item.arriveDayOffset,
        aircraft: 'Observed fare',
        price: item.price,
        currency: 'INR' as const,
        onTimePct: 85,
        baggage: 'See fare conditions',
        co2Kg: 0,
      };
    });
}

async function getTravelpayouts<T>(pathWithQuery: string): Promise<T> {
  const proxied = await fetchLiveProxyJson<T>('travelpayouts', pathWithQuery, { timeoutMs: 9000 });
  if (proxied) return proxied;
  const token = appConfig.fares.travelpayouts.token;
  if (!token) throw new Error('Live fare proxy unavailable');
  const url = `https://api.travelpayouts.com${pathWithQuery}${pathWithQuery.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`;
  return fetchJson<T>(url, { timeoutMs: 9000 });
}

function monthsForDates(dates: string[]): string[] {
  return Array.from(new Set(dates.map((d) => d.slice(0, 7))));
}

export async function fetchAviasalesData(request: FareRequest): Promise<LiveFareResult> {
  if (request.cabin !== 'Economy') throw new Error('Observed fare feed covers Economy only');

  const today = startOfDay(new Date());
  const forecastDates = Array.from({ length: 14 }, (_, i) => toISODate(addDays(today, i + 1)));
  const focusDates = [request.departDate, ...forecastDates];
  const months = monthsForDates(focusDates).slice(0, 3);
  const base = `origin=${encodeURIComponent(request.origin)}&destination=${encodeURIComponent(request.destination)}&currency=inr`;

  // Calendar (daily cheapest with airline + flight) and prices_for_dates
  // (flight numbers + exact segment duration) are the primary observed sources.
  const [calendarResults, datesResults, matrixResult] = await Promise.allSettled([
    Promise.all(months.map((month) =>
      getTravelpayouts<{ success?: boolean; data?: Record<string, ObservedPriceRow> }>(
        `/v1/prices/calendar?${base}&depart_date=${month}&calendar_type=departure_date`,
      ),
    )),
    Promise.all(months.map((month) =>
      getTravelpayouts<{ success?: boolean; data?: ObservedPriceRow[] }>(
        `/aviasales/v3/prices_for_dates?${base}&departure_at=${month}&one_way=true&sorting=price&unique=false&limit=50`,
      ),
    )),
    getTravelpayouts<{ success?: boolean; data?: ObservedPriceRow[] }>(`/v2/prices/month-matrix?${base}`),
  ]);

  const rows: ObservedPriceRow[] = [];
  if (calendarResults.status === 'fulfilled') {
    for (const res of calendarResults.value) {
      for (const [date, row] of Object.entries(res.data ?? {})) {
        rows.push({ ...row, depart_date: date });
      }
    }
  }
  if (datesResults.status === 'fulfilled') {
    for (const res of datesResults.value) rows.push(...(res.data ?? []));
  }
  if (matrixResult.status === 'fulfilled') {
    rows.push(...(matrixResult.value.data ?? []).filter((r) => r.actual !== false && r.trip_class === 0));
  }

  const observed = normalizeObservedRows(rows);
  if (observed.length < 2) throw new Error('No recently observed fares for this route');

  const bestByDate = new Map<string, ObservedFare>();
  for (const item of observed) {
    const existing = bestByDate.get(item.date);
    if (!existing || item.price < existing.price) bestByDate.set(item.date, item);
  }

  const forecastPrices: Record<string, number> = {};
  for (const date of forecastDates) {
    const found = bestByDate.get(date);
    if (found) forecastPrices[date] = found.price;
  }

  // Prefer a real observation on the selected date, otherwise the nearest date
  // within three days, otherwise the cheapest observed fare in the window.
  const targetTime = new Date(`${request.departDate}T12:00:00`).getTime();
  const ranked = Array.from(bestByDate.values()).sort((a, b) => {
    const da = Math.abs(new Date(`${a.date}T12:00:00`).getTime() - targetTime) / 86_400_000;
    const db = Math.abs(new Date(`${b.date}T12:00:00`).getTime() - targetTime) / 86_400_000;
    return da - db || a.price - b.price;
  });
  const preferred = ranked.find((o) => o.date === request.departDate)
    ?? ranked.find((o) => Math.abs(new Date(`${o.date}T12:00:00`).getTime() - targetTime) / 86_400_000 <= 3)
    ?? [...observed].sort((a, b) => a.price - b.price)[0];

  return {
    currentFare: preferred.price,
    airlines: observedToOffers(observed, request),
    forecastPrices,
    sourceLabel: 'Aviasales · Observed',
    notice: `Recently observed economy fares from Aviasales cache (${preferred.date}); verify live price before booking`,
  };
}
