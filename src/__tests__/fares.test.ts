import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearFareCache,
  getFareSnapshot,
  getFareSourceLabel,
  getInstantFareSnapshot,
} from '../services/fares/fareService';
import { buildMockFareSnapshot } from '../data/mockFares';
import { addDays, toISODate, startOfDay } from '../utils/dates';
import { formatINR, formatUSD } from '../utils/format';
import type { FareRequest } from '../services/fares/types';

function request(overrides: Partial<FareRequest> = {}): FareRequest {
  return {
    origin: 'MAA',
    destination: 'LHR',
    departDate: '2026-07-02',
    returnDate: '2026-07-09',
    tripType: 'round',
    cabin: 'Economy',
    passengers: 1,
    stops: 'any',
    ...overrides,
  };
}

describe('fare estimate snapshot', () => {
  it('builds a valid summary for MAA → LHR', () => {
    const snapshot = buildMockFareSnapshot(request());
    expect(snapshot.origin).toBe('MAA');
    expect(snapshot.destination).toBe('LHR');
    expect(snapshot.originCity).toBe('Chennai');
    expect(snapshot.destinationCity).toBe('London');
    expect(snapshot.currency).toBe('INR');
    expect(snapshot.currentFare).toBeGreaterThan(0);
    expect(snapshot.currentFareUsd).toBeGreaterThan(0);
    expect(formatINR(snapshot.currentFare)).toMatch(/^₹/);
    expect(formatUSD(snapshot.currentFareUsd)).toMatch(/^\$/);
    expect(snapshot.badge.startsWith('★')).toBe(true);
  });

  it('builds a 14-day forecast starting tomorrow with a single cheapest day', () => {
    const snapshot = buildMockFareSnapshot(request());
    expect(snapshot.forecast).toHaveLength(14);
    const tomorrow = toISODate(addDays(startOfDay(new Date()), 1));
    expect(snapshot.forecast[0]?.date).toBe(tomorrow);
    expect(snapshot.forecast.filter((d) => d.isCheapest)).toHaveLength(1);
    const min = Math.min(...snapshot.forecast.map((d) => d.price));
    expect(snapshot.cheapestDay.price).toBe(min);
    expect(snapshot.cheapestDay.isCheapest).toBe(true);
  });

  it('lists offers sorted by price and tags the cheapest', () => {
    const snapshot = buildMockFareSnapshot(request());
    expect(snapshot.airlines.length).toBeGreaterThanOrEqual(3);
    const prices = snapshot.airlines.map((a) => a.price);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
    expect(snapshot.airlines[0]?.tag).toBe('CHEAPEST');
    for (const offer of snapshot.airlines) {
      expect(offer.origin).toBe('MAA');
      expect(offer.destination).toBe('LHR');
      expect(offer.currency).toBe('INR');
      expect(offer.price).toBeGreaterThan(0);
    }
  });

  it('scales Business and First cabins above Economy', () => {
    const economy = buildMockFareSnapshot(request());
    const business = buildMockFareSnapshot(request({ cabin: 'Business' }));
    const first = buildMockFareSnapshot(request({ cabin: 'First' }));
    expect(business.currentFare).toBeGreaterThan(economy.currentFare);
    expect(first.currentFare).toBeGreaterThan(business.currentFare);
  });

  it('respects nonstop filter', () => {
    const snapshot = buildMockFareSnapshot(request({ stops: 'nonstop' }));
    expect(snapshot.airlines.every((a) => a.stops === 0)).toBe(true);
  });
});

describe('fareService', () => {
  beforeEach(() => clearFareCache());

  it('serves an instant snapshot without touching the network', () => {
    const instant = getInstantFareSnapshot(request());
    expect(instant.currentFare).toBeGreaterThan(0);
    expect(instant.forecast).toHaveLength(14);
    expect(['mock', 'mock-fallback', 'live']).toContain(instant.meta.source);
  });

  it('resolves asynchronously, caches, and labels the source', async () => {
    const snapshot = await getFareSnapshot(request());
    expect(['mock', 'mock-fallback', 'live']).toContain(snapshot.meta.source);
    expect(snapshot.currentFare).toBeGreaterThan(0);
    expect(getFareSourceLabel(snapshot)).toBeTruthy();
    expect(getInstantFareSnapshot(request())).toBe(snapshot);
  });
});
