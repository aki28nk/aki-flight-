import { getAirlineInfo } from '../../data/airlines';
import { addDays, startOfDay, toISODate } from '../../utils/dates';
import { roundTo100 } from '../../utils/format';
import { fetchJson } from '../http';
import type { AirlineOffer, FareRequest, LiveFareResult } from './types';

/**
 * Stopover public flight engine — keyless, CORS-open, verified live fares with
 * airline, flight number, departure/arrival times, duration, stops and booking
 * links. No API key or server proxy required.
 * https://stopover.fans/api
 */
const STOPOVER_API = 'https://esim.stopover.fans/api/search';

interface StopoverLeg {
  from?: string;
  to?: string;
  departAt?: string;
  arriveAt?: string;
  durationMin?: number;
  stops?: number;
  airline?: string;
  flightNumber?: string;
  seller?: string;
  price?: number;
  priceEur?: number;
  priceVerified?: boolean;
  url?: string;
  altUrl?: string;
}

interface StopoverItinerary {
  kind?: 'direct' | 'stopover';
  legs?: StopoverLeg[];
  total?: number;
  totalEur?: number;
  durationMin?: number;
}

interface StopoverResponse {
  results?: StopoverItinerary[];
  meta?: { stale?: boolean; fxRate?: number; currency?: string };
}

interface ParsedItinerary {
  date: string;
  departTime: string;
  arriveTime: string;
  arriveDayOffset: number;
  durationMin: number;
  stops: number;
  via?: string;
  airlineCode: string;
  flightNumber: string;
  price: number;
  bookingUrl?: string;
  priceVerified: boolean;
}

function isoTime(iso?: string): string {
  return typeof iso === 'string' && iso.length >= 16 ? iso.slice(11, 16) : '--:--';
}

function calendarDayOffset(fromIso?: string, toIso?: string): number {
  if (!fromIso || !toIso) return 0;
  const a = Date.parse(`${fromIso.slice(0, 10)}T12:00:00Z`);
  const b = Date.parse(`${toIso.slice(0, 10)}T12:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

function parseItinerary(item: StopoverItinerary, fxRate: number): ParsedItinerary | null {
  const legs = item.legs ?? [];
  const first = legs[0];
  const last = legs[legs.length - 1];
  if (!first?.departAt || !first.from || !last?.to) return null;

  const price = typeof item.total === 'number' && item.total > 0
    ? item.total
    : typeof item.totalEur === 'number' ? item.totalEur * fxRate : 0;
  if (price <= 0) return null;

  const stops = legs.reduce((sum, leg) => sum + Math.max(0, leg.stops ?? 0), 0) + Math.max(0, legs.length - 1);
  const rawAirline = (first.airline || '').trim().toUpperCase();
  const info = getAirlineInfo(/^[A-Z0-9]{2}$/.test(rawAirline) ? rawAirline : '');
  const digits = String(first.flightNumber || '').replace(/\D/g, '');
  const durationMin = Math.max(30, Math.round(
    typeof item.durationMin === 'number' && item.durationMin > 0
      ? item.durationMin
      : legs.reduce((sum, leg) => sum + (leg.durationMin ?? 0), 0),
  ));

  return {
    date: first.departAt.slice(0, 10),
    departTime: isoTime(first.departAt),
    arriveTime: isoTime(last.arriveAt),
    arriveDayOffset: calendarDayOffset(first.departAt, last.arriveAt),
    durationMin,
    stops,
    via: legs.length > 1 ? first.to : undefined,
    airlineCode: info.code,
    flightNumber: digits ? `${info.code} ${digits}` : `${info.code} LIVE`,
    price: Math.round(price),
    bookingUrl: first.url || first.altUrl,
    priceVerified: legs.some((leg) => leg.priceVerified === true),
  };
}

function buildUrl(params: {
  from: string;
  to: string;
  date: string;
  dateTo?: string;
  limit: number;
  flexDays?: number;
}): string {
  const query = new URLSearchParams({
    from: params.from,
    to: params.to,
    date: params.date,
    adults: '1',
    limit: String(params.limit),
    flexDays: String(params.flexDays ?? 0),
    currency: 'INR',
  });
  if (params.dateTo) query.set('dateTo', params.dateTo);
  return `${STOPOVER_API}?${query.toString()}`;
}

async function searchWindow(params: {
  from: string;
  to: string;
  date: string;
  dateTo?: string;
  limit: number;
  flexDays?: number;
}): Promise<{ itineraries: ParsedItinerary[]; fxRate: number; stale: boolean }> {
  const data = await fetchJson<StopoverResponse>(buildUrl(params), { timeoutMs: 12_000 });
  const fxRate = typeof data.meta?.fxRate === 'number' && data.meta.fxRate > 0 ? data.meta.fxRate : 90;
  const itineraries = (data.results ?? [])
    .map((item) => parseItinerary(item, fxRate))
    .filter((item): item is ParsedItinerary => item !== null)
    .sort((a, b) => a.price - b.price);
  if (itineraries.length === 0) throw new Error('No verified fares returned');
  return { itineraries, fxRate, stale: data.meta?.stale === true };
}

function dayDiff(a: string, b: string): number {
  return Math.abs(Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000;
}

export async function fetchStopoverFares(request: FareRequest): Promise<LiveFareResult> {
  const today = startOfDay(new Date());
  const forecastDates = Array.from({ length: 14 }, (_, i) => toISODate(addDays(today, i + 1)));
  const dates = [request.departDate, ...forecastDates];
  if (request.returnDate) dates.push(request.returnDate);
  const date = dates.reduce((min, d) => (d < min ? d : min), dates[0]);
  const latest = dates.reduce((max, d) => (d > max ? d : max), dates[0]);
  const maxDate = toISODate(addDays(new Date(`${date}T12:00:00Z`), 90));
  const dateTo = latest > maxDate ? maxDate : latest;

  const outbound = await searchWindow({
    from: request.origin,
    to: request.destination,
    date,
    dateTo,
    limit: 30,
  });

  let returnAddOn = 0;
  let returnUnavailable = false;
  if (request.tripType === 'round' && request.returnDate) {
    try {
      const inbound = await searchWindow({
        from: request.destination,
        to: request.origin,
        date: request.returnDate,
        limit: 10,
        flexDays: 3,
      });
      const exact = inbound.itineraries.find((o) => o.date === request.returnDate);
      returnAddOn = (exact ?? inbound.itineraries[0])?.price ?? 0;
    } catch {
      returnUnavailable = true;
    }
  }

  const withReturn = (price: number) => Math.round(price + returnAddOn);
  const ranked = outbound.itineraries
    .slice()
    .sort((a, b) => dayDiff(a.date, request.departDate) - dayDiff(b.date, request.departDate) || a.price - b.price);
  const preferred = ranked.find((o) => o.date === request.departDate)
    ?? ranked.find((o) => dayDiff(o.date, request.departDate) <= 3)
    ?? outbound.itineraries[0];

  const forecastPrices: Record<string, number> = {};
  for (const day of forecastDates) {
    const best = outbound.itineraries.find((o) => o.date === day);
    if (best) forecastPrices[day] = withReturn(best.price);
  }

  const seen = new Set<string>();
  const airlines: AirlineOffer[] = outbound.itineraries
    .filter((item) => {
      const key = `${item.flightNumber}|${item.departTime}|${item.price}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 10)
    .map((item, index) => {
      const info = getAirlineInfo(item.airlineCode);
      return {
        id: `${request.origin}-${request.destination}-stopover-${item.date}-${item.flightNumber.replace(/\s+/g, '')}-${index}`,
        airlineCode: info.code,
        airlineName: info.name,
        logo: info.logo,
        flightNumber: item.flightNumber,
        origin: request.origin,
        destination: request.destination,
        stops: item.stops,
        via: item.via,
        durationMin: item.durationMin,
        departTime: item.departTime,
        arriveTime: item.arriveTime,
        arriveDayOffset: item.arriveDayOffset,
        aircraft: 'Verified live fare',
        price: roundTo100(withReturn(item.price)),
        currency: 'INR' as const,
        onTimePct: 0,
        baggage: 'See fare conditions',
        co2Kg: 0,
        bookingUrl: item.bookingUrl,
        priceVerified: item.priceVerified,
      };
    });

  const notes = [
    returnAddOn > 0
      ? `Round-trip total = live outbound + cheapest live return one-way (₹${returnAddOn.toLocaleString('en-IN')})`
      : returnUnavailable ? 'Return-leg quote unavailable · showing live one-way fares' : '',
    outbound.stale ? 'Cached recently seen prices; confirm at booking' : 'Verified live prices; confirm at booking',
  ].filter(Boolean);

  return {
    currentFare: roundTo100(withReturn(preferred.price)),
    airlines,
    forecastPrices,
    sourceLabel: 'Stopover · Verified live',
    notice: notes.join(' · '),
  };
}
