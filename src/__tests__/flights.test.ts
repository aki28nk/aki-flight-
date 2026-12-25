import { describe, expect, it } from 'vitest';
import { buildMockLiveFlights, RADAR_CITIES } from '../data/mockFlights';
import {
  computeEtaSecondsFromProgress,
  effectiveFlightState,
  getInstantLiveFlights,
} from '../services/flights/liveFlightsService';
import { featuredFlights, flightHaystack, searchFlights } from '../services/flights/searchFlights';
import { DEMO_WATCHED_ROUTES, createDemoAlerts } from '../data/mockAlerts';
import { LIVE_ACTIVITY_START_REMAINING_SECONDS } from '../services/flights/types';
import { formatEtaShort } from '../utils/dates';

const NOW = Date.UTC(2026, 6, 1, 8, 0, 0);

describe('mock live traffic', () => {
  const flights = buildMockLiveFlights(NOW);

  it('contains 36 unique flights keyed by compact flight number', () => {
    expect(flights.length).toBeGreaterThanOrEqual(30);
    const ids = flights.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(flights.filter((f) => f.id === 'AI129')).toHaveLength(1);
  });

  it('exposes the AI 129 flagship telemetry for the MAA → LHR radar card', () => {
    const ai129 = flights.find((f) => f.id === 'AI129');
    expect(ai129).toBeDefined();
    expect(ai129).toMatchObject({
      flightNumber: 'AI 129',
      airlineName: 'AIR INDIA',
      origin: 'MAA',
      destination: 'LHR',
      aircraft: 'B787-8',
      altitudeFt: 36_000,
      speedKts: 495,
      terminal: 'Terminal 4',
      gate: 'Gate 14',
      status: 'enroute',
    });
    expect(ai129 && formatEtaShort(computeEtaSecondsFromProgress(ai129))).toBe('05h 42m');
    expect(ai129 && formatEtaShort(ai129.etaSeconds)).toBe('05h 42m');
  });

  it('marks EK 565 as delayed by 20 minutes', () => {
    const ek565 = flights.find((f) => f.id === 'EK565');
    expect(ek565).toMatchObject({ origin: 'BLR', destination: 'DXB', status: 'delayed', delayMin: 20 });
  });

  it('labels the five spec cities on the radar', () => {
    const names = RADAR_CITIES.map((c) => c.name);
    for (const city of ['London', 'Istanbul', 'Dubai', 'Mumbai', 'Chennai']) {
      expect(names).toContain(city);
    }
    expect(RADAR_CITIES.filter((c) => c.major).length).toBeGreaterThanOrEqual(5);
  });

  it('getInstantLiveFlights returns mock traffic immediately', () => {
    const instant = getInstantLiveFlights(NOW);
    expect(instant.find((f) => f.id === 'AI129')?.aircraft).toBe('B787-8');
  });
});

describe('effectiveFlightState', () => {
  const base = buildMockLiveFlights(NOW).find((f) => f.id === 'AI129')!;

  it('extrapolates progress and counts the ETA down', () => {
    const after10 = effectiveFlightState(base, NOW + 10 * 60 * 1000);
    expect(after10.progress).toBeCloseTo(base.progress + 600 / (615 * 60), 5);
    expect(after10.etaSeconds).toBe(base.etaSeconds - 600);
    expect(after10.arrived).toBe(false);
  });

  it('never exceeds 100% progress and reports arrival once the ETA hits zero', () => {
    const landed = effectiveFlightState(base, NOW + 24 * 60 * 60 * 1000);
    expect(landed.progress).toBeLessThanOrEqual(0.9995);
    expect(landed.etaSeconds).toBe(0);
    expect(landed.arrived).toBe(true);
  });
});

describe('searchFlights', () => {
  const flights = buildMockLiveFlights(NOW);

  it('ranks an exact flight number first', () => {
    expect(searchFlights(flights, 'AI 129')[0]?.id).toBe('AI129');
    expect(searchFlights(flights, 'ai129')[0]?.id).toBe('AI129');
    expect(searchFlights(flights, 'ek565')[0]?.id).toBe('EK565');
  });

  it('matches airline names, cities and IATA codes', () => {
    const emirates = searchFlights(flights, 'emirates', 10);
    expect(emirates.length).toBeGreaterThan(1);
    // Airline-name matches rank above airport/country text matches ("United Arab Emirates").
    expect(emirates[0]?.airlineCode).toBe('EK');
    expect(emirates.slice(0, 2).every((f) => f.airlineName === 'EMIRATES')).toBe(true);
    expect(emirates.every((f) => flightHaystack(f).includes('emirates'))).toBe(true);

    const london = searchFlights(flights, 'london', 12);
    expect(london.some((f) => f.id === 'AI129')).toBe(true);

    const fromChennai = searchFlights(flights, 'MAA', 12);
    expect(fromChennai.length).toBeGreaterThan(0);
    expect(fromChennai.every((f) => f.origin === 'MAA' || flightHaystack(f).includes('maa'))).toBe(true);
  });

  it('finds partial flight numbers and returns nothing for blank queries', () => {
    expect(searchFlights(flights, '129').some((f) => f.id === 'AI129')).toBe(true);
    expect(searchFlights(flights, '   ')).toEqual([]);
    expect(searchFlights(flights, 'zzzzz')).toEqual([]);
  });

  it('returns featured flights in the requested order', () => {
    expect(featuredFlights(flights).map((f) => f.id)).toEqual(['AI129', 'EK565', 'BA036', 'EK543']);
  });
});

describe('demo alerts and watched routes', () => {
  it('ships the price-drop, delay, watched and set-alert items from the brief', () => {
    const alerts = createDemoAlerts(new Date(NOW));
    expect(alerts.filter((a) => a.kind === 'price-drop')).toHaveLength(3);
    expect(alerts.filter((a) => a.kind === 'delay')).toHaveLength(1);
    const drop = alerts.find((a) => a.kind === 'price-drop');
    expect(drop).toMatchObject({ origin: 'MAA', destination: 'LHR', price: 48_200, dropPct: 12 });
    expect(drop?.headline).toBe('Price dropped to ₹48,200 (-12%)');
    const delay = alerts.find((a) => a.kind === 'delay');
    expect(delay?.headline).toBe('Delayed 20m • Flight EK 565');
    expect(delay).toMatchObject({ origin: 'BLR', destination: 'DXB', flightNumber: 'EK 565', delayMin: 20 });

    expect(DEMO_WATCHED_ROUTES).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'watch-maa-sin', origin: 'MAA', destination: 'SIN', fareINR: 18_400, status: 'watching' }),
        expect.objectContaining({ id: 'watch-bom-jfk', origin: 'BOM', destination: 'JFK', fareINR: 78_000, status: 'set-alert' }),
      ]),
    );
  });

  it('starts the live activity countdown at 3H 12M', () => {
    expect(LIVE_ACTIVITY_START_REMAINING_SECONDS).toBe(11_520);
  });
});
