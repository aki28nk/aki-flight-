import { CABIN_MULTIPLIERS, getAirlineInfo } from '../../data/airlines';
import { getAirport } from '../../data/airports';
import { appConfig, providerUrl } from '../config';
import { asArray, asNumber, asRecord, asString, fetchJson } from '../http';
import { fetchLiveProxyJson } from '../liveApi';
import { roundTo100 } from '../../utils/format';
import { addDays, toISODate } from '../../utils/dates';
import { startOfDay } from '../../utils/dates';
import type { AirlineOffer, CabinClass, FareRequest, LiveFareResult } from './types';

export interface FareAdapter {
  id: string;
  fetchLive(request: FareRequest): Promise<LiveFareResult>;
}

const CABIN_TO_API: Record<CabinClass, string> = {
  Economy: 'economy',
  Business: 'business',
  First: 'first',
};

const CURRENCY_TO_INR: Record<string, number> = {
  INR: 1,
  USD: 83.1,
  EUR: 90.2,
  GBP: 105.4,
  AED: 22.6,
  SGD: 61.8,
  QAR: 22.8,
  SAR: 22.2,
};

function logoFor(airlineCode: string) {
  return getAirlineInfo(airlineCode).logo;
}

function localTimeFromIso(value: string, fallback = '00:00'): { time: string; date: Date | null } {
  if (!value) return { time: fallback, date: null };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { time: fallback, date: null };
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  return { time: `${hh}:${mm}`, date };
}

function durationMinutes(startIso: string, endIso: string, fallback = 0): number {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return fallback;
  return Math.round((end - start) / 60000);
}

function flightNumber(raw: string, airlineCode: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, ' ');
  if (!cleaned) return `${airlineCode} 000`;
  if (/^[A-Z0-9]{2}\s?\d+/.test(cleaned) && cleaned.replace(/\s/g, '').startsWith(airlineCode)) {
    const digits = cleaned.replace(/^[A-Z0-9]{2}\s?/, '');
    return `${airlineCode} ${digits.padStart(3, '0')}`;
  }
  const digits = cleaned.replace(/\D/g, '') || '000';
  return `${airlineCode} ${digits}`;
}

/** Prefer the Vaanam proxy (server-side keys + CORS), fall back to direct. */
async function viaProxyOrDirect<T>(
  provider: string,
  proxyPath: string,
  directUrl: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<T> {
  try {
    const proxied = await fetchLiveProxyJson<T>(provider, proxyPath, init);
    if (proxied !== null) return proxied;
  } catch {
    // Proxy running but missing server key: try client-side credentials below.
  }
  return fetchJson<T>(directUrl, init);
}

/* ─────────────────────────── Duffel ─────────────────────────── */

async function fetchDuffel(request: FareRequest): Promise<LiveFareResult> {
  const token = appConfig.fares.duffel.accessToken;
  if (!token) throw new Error('Duffel access token missing');

  const slices: Record<string, string>[] = [
    { origin: request.origin, destination: request.destination, departure_date: request.departDate },
  ];
  if (request.tripType === 'round' && request.returnDate) {
    slices.push({ origin: request.destination, destination: request.origin, departure_date: request.returnDate });
  }

  const body = JSON.stringify({
    data: {
      slices,
      passengers: Array.from({ length: Math.max(1, request.passengers) }, () => ({ type: 'adult' })),
      cabin_class: CABIN_TO_API[request.cabin],
    },
  });
  const response = await viaProxyOrDirect<Record<string, unknown>>(
    'duffel',
    '/air/offer_requests?return_offers=true',
    providerUrl('duffel', 'https://api.duffel.com/air/offer_requests?return_offers=true'),
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Duffel-Version': 'v2',
        'Content-Type': 'application/json',
      },
      body,
    },
  );

  const offers = asArray(asRecord(asRecord(response.data).offers)).map(asRecord);
  if (offers.length === 0) throw new Error('Duffel returned no offers');

  const airlines: AirlineOffer[] = [];
  for (const offer of offers.slice(0, 8)) {
    const slicesOut = asArray(offer.slices).map(asRecord);
    const firstSlice = slicesOut[0] ?? {};
    const segments = asArray(firstSlice.segments).map(asRecord);
    if (segments.length === 0) continue;

    const firstSegment = segments[0];
    const lastSegment = segments[segments.length - 1];
    const carrier = asRecord(firstSegment.marketing_carrier);
    const airlineCode = (asString(carrier.iata_code) || asString(firstSegment.marketing_carrier_code) || 'XX').toUpperCase().slice(0, 2);
    const info = getAirlineInfo(airlineCode);
    const marketingNumber = asString(firstSegment.marketing_flight_number) || asString(firstSegment.flight_number);
    const departAt = asString(firstSegment.departing_at);
    const arriveAt = asString(lastSegment.arriving_at);
    const depart = localTimeFromIso(departAt);
    const arrive = localTimeFromIso(arriveAt);
    let dayOffset = 0;
    if (depart.date && arrive.date) {
      const diff = Math.round((arrive.date.getTime() - depart.date.getTime()) / 86_400_000);
      dayOffset = Math.max(0, Math.min(2, Math.floor(diff + 0.5)));
    }

    const rawTotal = asNumber(offer.total_amount, 0);
    const currency = asString(offer.total_currency, 'INR').toUpperCase();
    const fx = CURRENCY_TO_INR[currency] ?? 1;
    // Offers total all passengers; the UI compares per-adult fares.
    const perAdult = roundTo100((rawTotal * fx) / Math.max(1, request.passengers));

    airlines.push({
      id: asString(offer.id, `${request.origin}-${request.destination}-${info.code}-${airlines.length}`),
      airlineCode: info.code,
      airlineName: info.name,
      logo: logoFor(info.code),
      flightNumber: flightNumber(marketingNumber, info.code),
      origin: request.origin,
      destination: request.destination,
      stops: Math.max(0, segments.length - 1),
      via: segments.length > 1 ? asString(asRecord(segments[0].destination).iata_code) : undefined,
      durationMin: durationMinutes(departAt, arriveAt, Math.max(1, segments.length) * 300),
      departTime: depart.time,
      arriveTime: arrive.time,
      arriveDayOffset: dayOffset,
      aircraft: asString(asRecord(firstSegment.aircraft).name, 'Aircraft TBA'),
      price: perAdult,
      currency: 'INR',
      onTimePct: 85,
      baggage: 'See fare conditions',
      co2Kg: 0,
    });
  }

  if (airlines.length === 0) throw new Error('Duffel offers could not be normalized');
  airlines.sort((a, b) => a.price - b.price);
  return { currentFare: airlines[0].price, airlines };
}

/* ─────────────────────────── Travelpayouts ─────────────────────────── */

async function fetchTravelpayouts(request: FareRequest): Promise<LiveFareResult> {
  const token = appConfig.fares.travelpayouts.token;
  if (!token) throw new Error('Travelpayouts token missing');

  const offersPath = `/aviasales/v3/prices_for_dates?origin=${request.origin}&destination=${request.destination}&departure_at=${request.departDate.slice(0, 7)}&unique=false&sorting=price&direct=false&currency=inr&limit=8&page=1&one_way=true&token=${encodeURIComponent(token)}`;
  const offersResponse = await viaProxyOrDirect<Record<string, unknown>>(
    'travelpayouts',
    offersPath,
    providerUrl('travelpayouts', `https://api.travelpayouts.com${offersPath}`),
  );
  const rows = asArray(offersResponse.data).map(asRecord);
  if (rows.length === 0) throw new Error('Travelpayouts returned no fares');

  const airlines: AirlineOffer[] = [];
  for (const row of rows.slice(0, 8)) {
    const airlineCode = (asString(row.airline, 'XX') || 'XX').toUpperCase().slice(0, 2);
    const info = getAirlineInfo(airlineCode);
    const price = roundTo100(asNumber(row.price, 0) * (CABIN_MULTIPLIERS[request.cabin] ?? 1));
    if (price <= 0) continue;

    const departIso = asString(row.departure_at);
    const duration = Math.round(asNumber(row.duration_to, 0));
    const depart = localTimeFromIso(departIso);
    const departDate = depart.date ?? new Date();
    const arriveDate = new Date(departDate.getTime() + duration * 60000);
    const arriveTime = `${String(arriveDate.getUTCHours()).padStart(2, '0')}:${String(arriveDate.getUTCMinutes()).padStart(2, '0')}`;
    const arriveDayOffset = Math.max(0, Math.floor((departDate.getUTCHours() * 60 + departDate.getUTCMinutes() + duration) / 1440));

    airlines.push({
      id: `${request.origin}-${request.destination}-${airlineCode}-tp-${airlines.length}`,
      airlineCode: info.code,
      airlineName: info.name,
      logo: logoFor(info.code),
      flightNumber: flightNumber(asString(row.flight_number), info.code),
      origin: request.origin,
      destination: request.destination,
      stops: Math.max(0, asNumber(row.transfers, 0)),
      durationMin: duration || 600,
      departTime: depart.time,
      arriveTime,
      arriveDayOffset,
      aircraft: 'Aircraft TBA',
      price,
      currency: 'INR',
      onTimePct: 85,
      baggage: 'See fare conditions',
      co2Kg: 0,
    });
  }

  airlines.sort((a, b) => a.price - b.price);

  // Best-effort 14-day prediction from Travelpayouts' calendar endpoint.
  const forecastPrices: Record<string, number> = {};
  try {
    const today = startOfDay(new Date());
    const months = new Set<string>();
    for (let i = 1; i <= 14; i += 1) months.add(toISODate(addDays(today, i)).slice(0, 7));
    for (const month of months) {
      const calendarPath = `/v1/prices/calendar?origin=${request.origin}&destination=${request.destination}&depart_date=${month}&calendar_type=departure_date&currency=inr&token=${encodeURIComponent(token)}`;
      const calendar = await viaProxyOrDirect<Record<string, unknown>>(
        'travelpayouts',
        calendarPath,
        providerUrl('travelpayouts', `https://api.travelpayouts.com${calendarPath}`),
        { timeoutMs: 6000 },
      );
      const data = asRecord(calendar.data);
      for (const [date, value] of Object.entries(data)) {
        const price = asNumber(asRecord(value).price, 0);
        if (price > 0) forecastPrices[date] = roundTo100(price * (CABIN_MULTIPLIERS[request.cabin] ?? 1));
      }
    }
  } catch {
    // Forecast is optional here; the service blends the model curve when missing.
  }

  return {
    currentFare: airlines[0]?.price ?? 0,
    airlines,
    forecastPrices: Object.keys(forecastPrices).length >= 5 ? forecastPrices : undefined,
  };
}

/* ─────────────────────────── Skyscanner (RapidAPI Sky Scrapper) ─────────────────────────── */

async function fetchSkyscanner(request: FareRequest): Promise<LiveFareResult> {
  const { apiKey, apiHost } = appConfig.fares.skyscanner;
  if (!apiKey) throw new Error('Skyscanner API key missing');

  const origin = getAirport(request.origin);
  const destination = getAirport(request.destination);
  const params = new URLSearchParams({
    originSkyId: request.origin,
    destinationSkyId: request.destination,
    originEntityId: origin?.iata ?? request.origin,
    destinationEntityId: destination?.iata ?? request.destination,
    date: request.departDate,
    cabinClass: CABIN_TO_API[request.cabin],
    adults: String(Math.max(1, request.passengers)),
    sortBy: 'price_low',
    currency: 'INR',
    market: 'en-US',
    countryCode: 'IN',
  });
  if (request.tripType === 'round' && request.returnDate) params.set('returnDate', request.returnDate);

  const response = await viaProxyOrDirect<Record<string, unknown>>(
    'skyscanner',
    `/api/v1/flights/searchFlights?${params.toString()}`,
    providerUrl('skyscanner', `https://${apiHost}/api/v1/flights/searchFlights?${params.toString()}`),
    {
      headers: {
        'X-RapidAPI-Key': apiKey,
        'X-RapidAPI-Host': apiHost,
      },
    },
  );

  const itineraries = asArray(asRecord(asRecord(response.data).itineraries)).map(asRecord);
  if (itineraries.length === 0) throw new Error('Skyscanner returned no itineraries');

  const airlines: AirlineOffer[] = [];
  for (const itinerary of itineraries.slice(0, 8)) {
    const leg = asRecord(asArray(itinerary.legs)[0]);
    if (!leg) continue;
    const carriers = asRecord(asRecord(leg.carriers).marketing);
    const carrier = asRecord(carriers[0]);
    const rawCode = asString(carrier.alternateId, asString(carrier.id, 'XX')).split('_')[0] || 'XX';
    const info = getAirlineInfo(rawCode.toUpperCase().slice(0, 2));
    const price = roundTo100(asNumber(asRecord(itinerary.price).raw, 0));
    const departIso = asString(leg.departure);
    const arriveIso = asString(leg.arrival);
    const depart = localTimeFromIso(departIso);
    const arrive = localTimeFromIso(arriveIso);
    let dayOffset = 0;
    if (depart.date && arrive.date) {
      dayOffset = Math.max(0, Math.round((arrive.date.getTime() - depart.date.getTime()) / 86_400_000));
    }

    airlines.push({
      id: asString(itinerary.id, `${request.origin}-${request.destination}-${info.code}-sky-${airlines.length}`),
      airlineCode: info.code,
      airlineName: asString(carrier.name, info.name),
      logo: logoFor(info.code),
      flightNumber: flightNumber(asString(asRecord(asArray(leg.segments)[0]).flightNumber), info.code),
      origin: request.origin,
      destination: request.destination,
      stops: Math.max(0, asNumber(leg.stopCount, 0)),
      durationMin: asNumber(leg.durationInMinutes, 600),
      departTime: depart.time,
      arriveTime: arrive.time,
      arriveDayOffset: dayOffset,
      aircraft: 'Aircraft TBA',
      price,
      currency: 'INR',
      onTimePct: 85,
      baggage: 'See fare conditions',
      co2Kg: 0,
    });
  }

  if (airlines.length === 0) throw new Error('Skyscanner itineraries could not be normalized');
  airlines.sort((a, b) => a.price - b.price);
  return {
    currentFare: airlines[0].price,
    airlines,
  };
}

export function createFareAdapter(provider: string): FareAdapter | null {
  switch (provider) {
    case 'duffel':
      return { id: 'duffel', fetchLive: fetchDuffel };
    case 'travelpayouts':
      return { id: 'travelpayouts', fetchLive: fetchTravelpayouts };
    case 'skyscanner':
      return { id: 'skyscanner', fetchLive: fetchSkyscanner };
    default:
      return null;
  }
}
