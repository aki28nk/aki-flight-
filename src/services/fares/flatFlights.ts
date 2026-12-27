import { roundTo100 } from '../../utils/format';
import { fetchJson } from '../http';
import { fetchLiveProxyJson } from '../liveApi';
import type { AirlineOffer, FareRequest, LiveFareResult } from './types';

/**
 * Flat Flights — free, CORS-open, keyless business-class fare intelligence
 * aggregated daily from Aviasales across 2,150+ long-haul routes.
 * See https://flat.flights/llms.txt
 *
 * These are REAL observed round-trip business fares (not bookable quotes);
 * the UI labels them accordingly via `sourceLabel` / `notice`.
 */
const EUR_TO_INR = 90.2;

interface FlatFareRow {
  priceEur?: number;
  priceUsd?: number;
  depart?: string;
  return?: string | null;
  stops?: number;
  seenOn?: string;
}

interface FlatRoute {
  route?: string;
  origin?: { code?: string; city?: string };
  destination?: { code?: string; city?: string };
  distanceKm?: number;
  bookingLink?: string;
  cheapest?: FlatFareRow;
  firstClass?: FlatFareRow;
  oneWay?: FlatFareRow;
  fares?: FlatFareRow[];
  months?: Record<string, number>;
}

interface FlatFlightsResponse {
  found?: 'archive' | 'live';
  status?: string;
  route?: FlatRoute;
  fares?: FlatFareRow[];
  error?: string;
}

function inrFromEur(priceEur: number): number {
  return roundTo100(priceEur * EUR_TO_INR);
}

function toOffer(row: FlatFareRow, request: FareRequest, index: number, cabin: 'Business' | 'First'): AirlineOffer | null {
  if (!row.priceEur || !row.depart || !/^\d{4}-\d{2}-\d{2}$/.test(row.depart)) return null;
  const price = inrFromEur(row.priceEur);
  if (price <= 0) return null;
  // Flat Flights prices are round trip; dividing for one-way is an explicit
  // estimate and never presented as a booked one-way quote.
  const finalPrice = request.tripType === 'oneway' ? roundTo100(price * 0.58) : price;
  return {
    id: `${request.origin}-${request.destination}-flat-${cabin}-${row.depart}-${index}`,
    airlineCode: '',
    airlineName: `OBSERVED ${cabin.toUpperCase()}`,
    logo: 'generic',
    flightNumber: row.seenOn ? `Seen ${row.seenOn}` : '—',
    origin: request.origin,
    destination: request.destination,
    stops: Math.max(0, row.stops ?? 0),
    durationMin: 0,
    departTime: row.depart.slice(5),
    arriveTime: row.return ? row.return.slice(5) : '',
    arriveDayOffset: 0,
    aircraft: 'Observed fare',
    price: finalPrice,
    currency: 'INR',
    onTimePct: 85,
    baggage: 'See fare conditions',
    co2Kg: 0,
  };
}

export async function fetchFlatFlightsData(request: FareRequest): Promise<LiveFareResult> {
  if (request.cabin === 'Economy') throw new Error('Flat Flights covers Business & First only');
  const cabin = request.cabin;
  const query = `/api/fares/?from=${encodeURIComponent(request.origin)}&to=${encodeURIComponent(request.destination)}${cabin === 'First' ? '&cabin=first' : ''}`;

  let data: FlatFlightsResponse | null = null;
  try {
    data = await fetchLiveProxyJson<FlatFlightsResponse>('flatflights', query, { timeoutMs: 9000 });
  } catch { /* fall back to direct CORS-open call */ }
  if (!data) {
    data = await fetchJson<FlatFlightsResponse>(`https://flat.flights${query}`, { timeoutMs: 9000 });
  }
  if (data.error) throw new Error(data.error);

  const route = data.route;
  const rows = route?.fares ?? data.fares ?? [];
  const primary = cabin === 'First' ? (route?.firstClass ?? route?.cheapest) : (route?.cheapest ?? rows[0]);
  const offers = (rows.length > 0 ? rows : primary ? [primary] : [])
    .map((row, i) => toOffer(row, request, i, cabin))
    .filter((o): o is AirlineOffer => o !== null)
    .sort((a, b) => a.price - b.price)
    .slice(0, 6);

  const basePrice = primary ? inrFromEur(primary.priceEur ?? 0) : 0;
  if (basePrice <= 0 || offers.length === 0) {
    throw new Error('No observed premium fares for this route');
  }
  const currentFare = request.tripType === 'oneway' ? roundTo100(basePrice * 0.58) : basePrice;
  const isVerifiedLive = data.found === 'live' && data.status === 'live';

  const forecastPrices: Record<string, number> = {};
  for (const [month, eur] of Object.entries(route?.months ?? {})) {
    if (eur > 0) forecastPrices[`${month}-15`] = inrFromEur(eur);
  }

  return {
    currentFare,
    airlines: offers,
    forecastPrices: Object.keys(forecastPrices).length > 0 ? forecastPrices : undefined,
    sourceLabel: isVerifiedLive ? 'Flat Flights · Verified live' : 'Flat Flights · Observed',
    notice: isVerifiedLive
      ? 'Live verified business/first fares from Flat Flights (Aviasales); confirm before booking'
      : `Recently observed ${cabin.toLowerCase()} fares from Flat Flights (Aviasales), seen on ${primary?.seenOn ?? 'recent dates'}; not a live bookable quote`,
  };
}
