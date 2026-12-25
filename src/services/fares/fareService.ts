import { buildMockFareSnapshot, getRouteProfile } from '../../data/mockFares';
import { appConfig, isLiveFaresEnabled } from '../config';
import { roundTo100 } from '../../utils/format';
import { createFareAdapter } from './providers';
import type { AirlineOffer, FareRequest, FareSnapshot, ForecastDay, LiveFareResult } from './types';

const fareCache = new Map<string, FareSnapshot>();

export function clearFareCache(): void {
  fareCache.clear();
}

function cacheKey(request: FareRequest): string {
  return [
    request.origin,
    request.destination,
    request.departDate,
    request.returnDate ?? '',
    request.tripType,
    request.cabin,
    request.passengers,
  ].join('|');
}

function tagOffers(offers: AirlineOffer[]): AirlineOffer[] {
  if (offers.length === 0) return offers;
  const lowest = Math.min(...offers.map((offer) => offer.price));
  const fastest = Math.min(...offers.map((offer) => offer.durationMin));
  return offers.map((offer) => ({
    ...offer,
    tag: offer.price === lowest ? 'CHEAPEST' : offer.durationMin === fastest ? 'FASTEST' : undefined,
  }));
}

function markCheapest(days: ForecastDay[]): ForecastDay[] {
  const minPrice = Math.min(...days.map((day) => day.price));
  const cheapest = days.find((day) => day.price === minPrice);
  return days.map((day) => ({ ...day, isCheapest: day === cheapest }));
}

function mergeLiveSnapshot(baseline: FareSnapshot, live: LiveFareResult, provider: string): FareSnapshot {
  if (!Number.isFinite(live.currentFare) || live.currentFare <= 0) {
    throw new Error('Live fare response contained an invalid price');
  }

  const ratio = live.currentFare / Math.max(1, baseline.currentFare);
  const observed = live.forecastPrices;
  let forecast = baseline.forecast.map((day) => ({
    ...day,
    price: observed?.[day.date] ?? roundTo100(day.price * ratio),
    isCheapest: false,
  }));
  forecast = markCheapest(forecast);
  const cheapestDay = forecast.find((day) => day.isCheapest) ?? forecast[0];
  const averageFare = Math.round(forecast.reduce((sum, day) => sum + day.price, 0) / forecast.length);
  const hasObservedCurve = Boolean(observed && Object.keys(observed).length >= 5);

  let badge = baseline.badge;
  if (hasObservedCurve) {
    const low = Math.min(...forecast.map((day) => day.price));
    if (cheapestDay.price < averageFare * 0.92) {
      badge = `★ 14-DAY LOW ₹${low.toLocaleString('en-IN')} - SET AN ALERT`;
    }
  }

  const airlines = tagOffers(live.airlines.length > 0 ? live.airlines : baseline.airlines);

  return {
    ...baseline,
    currentFare: roundTo100(live.currentFare),
    currentFareUsd: Math.round(live.currentFare / baseline.usdRate),
    badge,
    forecast,
    cheapestDay,
    averageFare,
    airlines,
    meta: {
      source: 'live',
      provider,
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Returns a complete fare snapshot for the request.
 * - Demo mode (default): instant local dataset, no network calls.
 * - Live mode: calls the configured adapter; on any failure/timeout it silently
 *   falls back to the demo dataset and marks `meta.source = 'mock-fallback'`.
 */
export async function getFareSnapshot(request: FareRequest, options: { force?: boolean } = {}): Promise<FareSnapshot> {
  const key = cacheKey(request);
  if (!options.force) {
    const cached = fareCache.get(key);
    if (cached) return cached;
  }

  const baseline = buildMockFareSnapshot(request);
  const adapter = isLiveFaresEnabled() ? createFareAdapter(appConfig.fares.provider) : null;

  if (!adapter) {
    const demo = { ...baseline, meta: { ...baseline.meta, source: 'mock' as const, provider: 'Vaanam demo dataset' } };
    fareCache.set(key, demo);
    return demo;
  }

  try {
    const live = await adapter.fetchLive(request);
    const merged = mergeLiveSnapshot(baseline, live, adapter.id);
    fareCache.set(key, merged);
    return merged;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Provider unavailable';
    const fallback: FareSnapshot = {
      ...baseline,
      meta: {
        ...baseline.meta,
        source: 'mock-fallback',
        provider: adapter.id,
        notice: `${adapter.id} unavailable (${message}) — showing demo fares`,
      },
    };
    fareCache.set(key, fallback);
    return fallback;
  }
}

/** Synchronous baseline used for first paint; replaced by getFareSnapshot when live mode is on. */
export function getInstantFareSnapshot(request: FareRequest): FareSnapshot {
  const key = cacheKey(request);
  return fareCache.get(key) ?? buildMockFareSnapshot(request);
}

export function getFareSourceLabel(snapshot: FareSnapshot): string {
  switch (snapshot.meta.source) {
    case 'live':
      return `Live · ${snapshot.meta.provider}`;
    case 'mock-fallback':
      return `Demo fallback · ${snapshot.meta.notice ?? snapshot.meta.provider}`;
    default:
      return 'Demo dataset';
  }
}

export { getRouteProfile };
