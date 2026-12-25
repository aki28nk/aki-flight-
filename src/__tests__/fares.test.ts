import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearFareCache,
  getFareSnapshot,
  getFareSourceLabel,
  getInstantFareSnapshot,
} from '../services/fares/fareService';
import { buildMockFareSnapshot } from '../data/mockFares';
import { addDays, toISODate } from '../utils/dates';
import { formatINR, formatUSD } from '../utils/format';
import type { FareRequest } from '../services/fares/types';

const FIXED_TODAY = new Date(2026, 5, 15, 10, 0, 0); // 15 Jun 2026

function request(overrides: Partial<FareRequest> = {}): FareRequest {
  return {
    origin: 'MAA',
    destination: 'LHR',
    departDate: '2026-07-02',
    returnDate: '2026-07-09',
    tripType: 'round',
    cabin: 'Economy',
    passengers: 1,
    ...overrides,
  };
}

describe('MAA → LHR demo fare snapshot', () => {
  it('matches the flagship summary fare, USD conversion and badge', () => {
    const snapshot = buildMockFareSnapshot(request(), FIXED_TODAY);
    expect(snapshot.origin).toBe('MAA');
    expect(snapshot.destination).toBe('LHR');
    expect(snapshot.currentFare).toBe(48_200);
    expect(snapshot.currentFareUsd).toBe(580);
    expect(formatINR(snapshot.currentFare)).toBe('₹48,200');
    expect(formatUSD(snapshot.currentFareUsd)).toBe('$580');
    expect(snapshot.badge).toBe('★ LOWEST IN 30 DAYS - BOOK NOW');
  });

  it('builds a 14-day forecast starting tomorrow with the cheapest day at index 8', () => {
    const snapshot = buildMockFareSnapshot(request(), FIXED_TODAY);
    expect(snapshot.forecast).toHaveLength(14);
    expect(snapshot.forecast[0]?.date).toBe(toISODate(addDays(FIXED_TODAY, 1)));
    expect(snapshot.forecast[13]?.date).toBe(toISODate(addDays(FIXED_TODAY, 14)));
    expect(snapshot.forecast[8]?.price).toBe(42_500);
    expect(snapshot.cheapestDay.date).toBe(snapshot.forecast[8]?.date);
    expect(snapshot.forecast[8]?.isCheapest).toBe(true);
    expect(snapshot.forecast.filter((d) => d.isCheapest)).toHaveLength(1);
    // The cheapest day is the minimum of the whole curve.
    expect(Math.min(...snapshot.forecast.map((d) => d.price))).toBe(42_500);
  });

  it('lists the three flagship offers sorted by price with correct tags', () => {
    const snapshot = buildMockFareSnapshot(request(), FIXED_TODAY);
    expect(snapshot.airlines.map((a) => `${a.airlineName} ${a.flightNumber}`)).toEqual([
      'AIR INDIA AI 129',
      'EMIRATES EK 543',
      'BRITISH AIRWAYS BA 036',
    ]);
    const [airIndia, emirates, british] = snapshot.airlines;
    expect(airIndia.price).toBe(48_200);
    expect(airIndia.stops).toBe(0);
    expect(airIndia.durationMin).toBe(615);
    expect(airIndia.tag).toBe('CHEAPEST');
    expect(emirates.stops).toBe(1);
    expect(emirates.via).toBe('DXB');
    expect(emirates.tag).toBeUndefined();
    expect(british.stops).toBe(0);
    expect(british.durationMin).toBe(645);
    expect(british.price).toBe(54_800);
  });

  it('scales Business and First cabins with the cabin multipliers', () => {
    const economy = buildMockFareSnapshot(request(), FIXED_TODAY);
    const business = buildMockFareSnapshot(request({ cabin: 'Business' }), FIXED_TODAY);
    const first = buildMockFareSnapshot(request({ cabin: 'First' }), FIXED_TODAY);
    expect(business.currentFare).toBe(Math.round((48_200 * 2.65) / 100) * 100);
    expect(first.currentFare).toBe(Math.round((48_200 * 4.4) / 100) * 100);
    expect(business.cheapestDay.price).toBe(Math.round((42_500 * 2.65) / 100) * 100);
    expect(business.airlines[0]?.price).toBe(business.currentFare);
    expect(economy.airlines[0]?.id).not.toBe(business.airlines[0]?.id);
  });

  it('produces a deterministic generic profile for routes without a hand-tuned dataset', () => {
    const snapshot = buildMockFareSnapshot(request({ origin: 'MAA', destination: 'NRT' }), FIXED_TODAY);
    expect(snapshot.forecast).toHaveLength(14);
    expect(snapshot.airlines.length).toBeGreaterThanOrEqual(3);
    expect(snapshot.currentFare).toBeGreaterThan(0);
    expect(snapshot.badge.startsWith('★')).toBe(true);
    // Offers stay sorted by price after tagging.
    const prices = snapshot.airlines.map((a) => a.price);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
    expect(snapshot.airlines[0]?.tag).toBe('CHEAPEST');
  });
});

describe('fareService (demo mode)', () => {
  beforeEach(() => clearFareCache());

  it('serves an instant mock snapshot without touching the network', () => {
    const instant = getInstantFareSnapshot(request());
    expect(instant.currentFare).toBe(48_200);
    expect(instant.cheapestDay.price).toBe(42_500);
    expect(instant.meta.source).toBe('mock');
  });

  it('resolves asynchronously in demo mode, caches, and labels the source', async () => {
    const snapshot = await getFareSnapshot(request());
    expect(snapshot.meta.source).toBe('mock');
    expect(snapshot.currentFare).toBe(48_200);
    expect(getFareSourceLabel(snapshot)).toBe('Demo dataset');
    // Cached value is returned by the synchronous getter after first load.
    expect(getInstantFareSnapshot(request())).toBe(snapshot);
  });
});
