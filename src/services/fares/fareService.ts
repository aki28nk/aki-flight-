import { buildMockFareSnapshot } from '../../data/mockFares';
import { appConfig, isLiveFaresEnabled } from '../config';
import { roundTo100 } from '../../utils/format';
import { fetchAviasalesData } from './aviasalesData';
import { fetchFlatFlightsData } from './flatFlights';
import { createFareAdapter, type FareAdapter } from './providers';
import { fetchStopoverFares } from './stopoverFares';
import type { AirlineOffer, FareRequest, FareSnapshot, ForecastDay, LiveFareResult } from './types';

const fareCache = new Map<string, { snapshot: FareSnapshot; at: number }>();
const LIVE_TTL_MS = 15 * 60 * 1000;
const FALLBACK_TTL_MS = 5 * 60 * 1000;
export function clearFareCache(): void { fareCache.clear(); }

function cacheKey(request: FareRequest): string {
  return [request.origin, request.destination, request.departDate, request.returnDate ?? '', request.tripType, request.cabin, request.passengers, request.stops].join('|');
}

function tagOffers(offers: AirlineOffer[]): AirlineOffer[] {
  if (offers.length === 0) return offers;
  const sorted = [...offers].sort((a, b) => a.price - b.price);
  const cheapest = sorted[0]?.price;
  const fastest = Math.min(...offers.map((o) => o.durationMin));
  return offers.map((offer) => ({
    ...offer,
    tag: offer.price === cheapest ? 'CHEAPEST' : offer.durationMin === fastest ? 'FASTEST' : undefined,
  }));
}

function markCheapest(days: ForecastDay[]): ForecastDay[] {
  const candidates = days.filter((day) => !day.estimated);
  const pool = candidates.length >= 3 ? candidates : days;
  const minPrice = Math.min(...pool.map((day) => day.price));
  let marked = false;
  return days.map((day) => {
    const isCheapest = !marked && day.price === minPrice && pool.includes(day);
    if (isCheapest) marked = true;
    return { ...day, isCheapest };
  });
}

function mergeLiveSnapshot(baseline: FareSnapshot, live: LiveFareResult, adapter: FareAdapter): FareSnapshot {
  if (!Number.isFinite(live.currentFare) || live.currentFare <= 0) throw new Error('Invalid live fare');
  const observed = live.forecastPrices ?? {};
  const observedValues = Object.values(observed).filter((p) => Number.isFinite(p) && p > 0);
  const ratio = live.currentFare / Math.max(1, baseline.currentFare);
  const fallbackPrice = observedValues.length > 0
    ? Math.round(observedValues.reduce((s, p) => s + p, 0) / observedValues.length)
    : roundTo100(baseline.currentFare * ratio);

  const forecast = markCheapest(baseline.forecast.map((day) => {
    const price = observed[day.date] ?? fallbackPrice;
    return { ...day, price: roundTo100(price), estimated: observed[day.date] === undefined, isCheapest: false };
  }));
  const cheapestDay = forecast.find((day) => day.isCheapest) ?? forecast[0];
  const averageFare = Math.round(forecast.reduce((sum, day) => sum + day.price, 0) / forecast.length);
  const airlines = tagOffers(live.airlines.length > 0 ? live.airlines : baseline.airlines);
  const observedDays = forecast.filter((d) => !d.estimated);
  const lowestPool = observedDays.length >= 3 ? observedDays : forecast;
  const lowest = Math.min(...lowestPool.map((d) => d.price));

  return {
    ...baseline,
    currentFare: roundTo100(live.currentFare),
    currentFareUsd: Math.round(live.currentFare / baseline.usdRate),
    badge: `★ LOWEST IN 14 DAYS ₹${lowest.toLocaleString('en-IN')} · SET AN ALERT`,
    forecast,
    cheapestDay,
    averageFare,
    airlines,
    meta: {
      source: 'live',
      provider: live.sourceLabel ?? adapter.id,
      updatedAt: new Date().toISOString(),
      notice: live.notice,
    },
  };
}

function selectAdapters(request: FareRequest): FareAdapter[] {
  const adapters: FareAdapter[] = [];
  if (isLiveFaresEnabled()) {
    const configured = createFareAdapter(appConfig.fares.provider);
    if (configured) adapters.push(configured);
  }
  // Keyless real fares that work with zero setup:
  // Stopover (verified live economy + booking links), Aviasales economy cache
  // via the Vaanam proxy, and Flat Flights for premium long-haul routes.
  if (request.cabin === 'Economy') {
    adapters.push({ id: 'stopover', fetchLive: fetchStopoverFares });
    adapters.push({ id: 'aviasales-data', fetchLive: fetchAviasalesData });
  } else {
    adapters.push({ id: 'flatflights', fetchLive: fetchFlatFlightsData });
  }
  return adapters;
}

export async function getFareSnapshot(request: FareRequest, options: { force?: boolean } = {}): Promise<FareSnapshot> {
  const key = cacheKey(request);
  const now = Date.now();
  const cached = fareCache.get(key);
  if (!options.force && cached && now - cached.at < (cached.snapshot.meta.source === 'live' ? LIVE_TTL_MS : FALLBACK_TTL_MS)) {
    return cached.snapshot;
  }
  const baseline = buildMockFareSnapshot(request);
  const adapters = selectAdapters(request);
  const errors: string[] = [];

  for (const adapter of adapters) {
    try {
      const live = await adapter.fetchLive(request);
      const merged = mergeLiveSnapshot(baseline, live, adapter);
      fareCache.set(key, { snapshot: merged, at: now });
      return merged;
    } catch (error) {
      errors.push(`${adapter.id}: ${error instanceof Error ? error.message : 'unavailable'}`);
    }
  }

  const fallback: FareSnapshot = {
    ...baseline,
    meta: {
      ...baseline.meta,
      source: 'mock-fallback',
      provider: 'Estimate',
      notice: `Live fare sources unavailable (${errors.slice(0, 2).join('; ')}). Showing estimate.`,
    },
  };
  fareCache.set(key, { snapshot: fallback, at: now });
  return fallback;
}

export function getInstantFareSnapshot(request: FareRequest): FareSnapshot {
  const key = cacheKey(request);
  return fareCache.get(key)?.snapshot ?? buildMockFareSnapshot(request);
}

export function getFareSourceLabel(snapshot: FareSnapshot): string {
  if (snapshot.meta.source === 'live') return `Live · ${snapshot.meta.provider}`;
  if (snapshot.meta.source === 'mock-fallback') return snapshot.meta.notice ?? 'Fallback estimate';
  return snapshot.meta.provider || 'Estimate';
}
