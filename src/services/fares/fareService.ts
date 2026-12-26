import { buildMockFareSnapshot } from '../../data/mockFares';
import { appConfig, isLiveFaresEnabled } from '../config';
import { roundTo100 } from '../../utils/format';
import { createFareAdapter } from './providers';
import type { AirlineOffer, FareRequest, FareSnapshot, ForecastDay, LiveFareResult } from './types';

const fareCache = new Map<string, FareSnapshot>();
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
  const minPrice = Math.min(...days.map((day) => day.price));
  let marked = false;
  return days.map((day) => {
    const isCheapest = !marked && day.price === minPrice;
    if (isCheapest) marked = true;
    return { ...day, isCheapest };
  });
}

function mergeLiveSnapshot(baseline: FareSnapshot, live: LiveFareResult, provider: string): FareSnapshot {
  if (!Number.isFinite(live.currentFare) || live.currentFare <= 0) throw new Error('Invalid live fare');
  const ratio = live.currentFare / Math.max(1, baseline.currentFare);
  const observed = live.forecastPrices;
  let forecast = baseline.forecast.map((day) => ({ ...day, price: observed?.[day.date] ?? roundTo100(day.price * ratio), isCheapest: false }));
  forecast = markCheapest(forecast);
  const cheapestDay = forecast.find((day) => day.isCheapest) ?? forecast[0];
  const averageFare = Math.round(forecast.reduce((sum, day) => sum + day.price, 0) / forecast.length);
  const airlines = tagOffers(live.airlines.length > 0 ? live.airlines : baseline.airlines);
  return {
    ...baseline,
    currentFare: roundTo100(live.currentFare),
    currentFareUsd: Math.round(live.currentFare / baseline.usdRate),
    badge: `★ LOWEST IN 14 DAYS ₹${Math.min(...forecast.map((d) => d.price)).toLocaleString('en-IN')} · SET AN ALERT`,
    forecast,
    cheapestDay,
    averageFare,
    airlines,
    meta: { source: 'live', provider, updatedAt: new Date().toISOString() },
  };
}

export async function getFareSnapshot(request: FareRequest, options: { force?: boolean } = {}): Promise<FareSnapshot> {
  const key = cacheKey(request);
  if (!options.force) { const cached = fareCache.get(key); if (cached) return cached; }
  const baseline = buildMockFareSnapshot(request);
  const adapter = isLiveFaresEnabled() ? createFareAdapter(appConfig.fares.provider) : null;
  if (!adapter) { fareCache.set(key, baseline); return baseline; }
  try {
    const live = await adapter.fetchLive(request);
    const merged = mergeLiveSnapshot(baseline, live, adapter.id);
    fareCache.set(key, merged);
    return merged;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Provider unavailable';
    const fallback: FareSnapshot = { ...baseline, meta: { ...baseline.meta, source: 'mock-fallback', provider: adapter.id, notice: `Live provider unavailable (${message}). Showing estimate.` } };
    fareCache.set(key, fallback);
    return fallback;
  }
}

export function getInstantFareSnapshot(request: FareRequest): FareSnapshot {
  const key = cacheKey(request);
  return fareCache.get(key) ?? buildMockFareSnapshot(request);
}

export function getFareSourceLabel(snapshot: FareSnapshot): string {
  if (snapshot.meta.source === 'live') return `Live · ${snapshot.meta.provider}`;
  if (snapshot.meta.source === 'mock-fallback') return snapshot.meta.notice ?? 'Fallback estimate';
  return snapshot.meta.provider || 'Estimate';
}


