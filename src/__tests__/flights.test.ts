import { describe, expect, it } from 'vitest';
import { getAirlineInfo } from '../data/airlines';
import { computeEtaSecondsFromProgress, effectiveFlightState, getInstantLiveFlights } from '../services/flights/liveFlightsService';
import { DEFAULT_NOTIFICATION_SETTINGS } from '../data/mockAlerts';
import { LIVE_ACTIVITY_START_REMAINING_SECONDS } from '../services/flights/types';
import { formatEtaShort } from '../utils/dates';

const NOW = Date.UTC(2026, 6, 1, 8, 0, 0);

describe('live flight helpers', () => {
  it('getInstantLiveFlights returns an array (possibly empty before first fetch)', () => {
    const instant = getInstantLiveFlights(NOW);
    expect(Array.isArray(instant)).toBe(true);
  });

  it('computes ETA seconds from progress and duration', () => {
    expect(computeEtaSecondsFromProgress({ progress: 0.25, durationMin: 600 })).toBe(27_000);
    expect(computeEtaSecondsFromProgress({ progress: 1, durationMin: 600 })).toBe(0);
  });

  it('extrapolates flight motion over time and clamps at arrival', () => {
    const flight = {
      id: 'TEST1',
      airlineName: 'Test',
      airlineCode: 'TS',
      logo: getAirlineInfo('TS').logo,
      flightNumber: 'TS 1',
      callsign: 'TST1',
      origin: 'MAA',
      destination: 'LHR',
      aircraft: 'A320',
      altitudeFt: 35000,
      speedKts: 450,
      progress: 0.5,
      durationMin: 100,
      etaSeconds: 3000,
      status: 'enroute' as const,
      terminal: '—',
      gate: '—',
      departTime: '10:00',
      arriveTime: '11:40',
      sampledAt: NOW,
    };
    const mid = effectiveFlightState(flight, NOW + 10 * 60 * 1000);
    expect(mid.progress).toBeCloseTo(0.6, 2);
    expect(mid.etaSeconds).toBe(2400);
    expect(mid.arrived).toBe(false);

    const done = effectiveFlightState(flight, NOW + 200 * 60 * 1000);
    expect(done.etaSeconds).toBe(0);
    expect(done.arrived).toBe(true);
    expect(done.progress).toBeLessThanOrEqual(1);
  });
});

describe('formatting and defaults', () => {
  it('formats ETA compactly', () => {
    expect(formatEtaShort(LIVE_ACTIVITY_START_REMAINING_SECONDS).toLowerCase()).toBe('03h 12m');
    expect(formatEtaShort(45 * 60).toLowerCase()).toBe('00h 45m');
  });

  it('has sensible notification defaults', () => {
    expect(DEFAULT_NOTIFICATION_SETTINGS.priceDrops).toBe(true);
    expect(DEFAULT_NOTIFICATION_SETTINGS.flightStatus).toBe(true);
    expect(DEFAULT_NOTIFICATION_SETTINGS.liveActivities).toBe(true);
  });
});
