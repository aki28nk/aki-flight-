import { buildMockLiveFlights } from '../../data/mockFlights';
import { appConfig, isLiveFlightsEnabled } from '../config';
import { todayISO } from '../../utils/dates';
import { createFlightAdapter } from './providers';
import type {
  FlightAdapter,
  FlightLookup,
  LiveFlight,
  LiveFlightPatch,
  LiveFlightsResult,
} from './types';

/** Flights refreshed from the live provider when live mode is enabled. */
const LIVE_LOOKUPS: FlightLookup[] = [
  { flightNumber: 'AI 129', callsign: 'AIC129', origin: 'MAA', destination: 'LHR' },
  { flightNumber: 'EK 565', callsign: 'UAE565', origin: 'BLR', destination: 'DXB' },
];

let cachedResult: LiveFlightsResult | null = null;

function applyPatch(flight: LiveFlight, patch: LiveFlightPatch, nowMs: number): LiveFlight {
  const progress = patch.progress ?? flight.progress;
  const durationSec = flight.durationMin * 60;
  const etaSeconds =
    patch.etaSeconds !== undefined
      ? Math.max(0, patch.etaSeconds)
      : Math.max(0, Math.round((1 - progress) * durationSec));

  return {
    ...flight,
    origin: patch.origin ?? flight.origin,
    destination: patch.destination ?? flight.destination,
    aircraft: patch.aircraft ?? flight.aircraft,
    altitudeFt: patch.altitudeFt ?? flight.altitudeFt,
    speedKts: patch.speedKts ?? flight.speedKts,
    progress,
    etaSeconds,
    status: patch.status ?? flight.status,
    delayMin: patch.delayMin ?? flight.delayMin,
    terminal: patch.terminal ? `Terminal ${patch.terminal.replace(/^terminal\s*/i, '')}` : flight.terminal,
    gate: patch.gate ? `Gate ${patch.gate.replace(/^gate\s*/i, '')}` : flight.gate,
    departTime: patch.departTime ?? flight.departTime,
    arriveTime: patch.arriveTime ?? flight.arriveTime,
    sampledAt: nowMs,
  };
}

async function enrichWithLiveProvider(
  adapter: FlightAdapter,
  baseline: LiveFlight[],
  nowMs: number,
  isoDate: string,
): Promise<{ flights: LiveFlight[]; applied: number }> {
  const results = await Promise.allSettled(
    LIVE_LOOKUPS.map(async (lookup) => ({ lookup, patch: await adapter.fetchFlight(lookup, isoDate) })),
  );

  let applied = 0;
  const patches = new Map<string, LiveFlightPatch>();
  for (const result of results) {
    if (result.status === 'fulfilled' && result.value.patch) {
      const key = result.value.lookup.flightNumber.replace(/\s+/g, '').toUpperCase();
      patches.set(key, { ...result.value.patch, flightNumber: result.value.lookup.flightNumber });
    }
  }

  const flights = baseline.map((flight) => {
    const patch = patches.get(flight.id);
    if (!patch) return flight;
    applied += 1;
    return applyPatch(flight, patch, nowMs);
  });

  return { flights, applied };
}

/**
 * Live radar dataset.
 * · Demo mode → simulated global traffic from bundled seeds, extrapolated in real time.
 * · Live mode  → tracked flights are refreshed from the configured provider and merged
 *                with the simulated traffic; any failure falls back cleanly to demo data.
 */
export async function getLiveFlights(options: { force?: boolean; now?: number } = {}): Promise<LiveFlightsResult> {
  if (!options.force && cachedResult) return cachedResult;

  const nowMs = options.now ?? Date.now();
  const baseline = buildMockLiveFlights(nowMs);
  const demo: LiveFlightsResult = {
    flights: baseline,
    meta: { source: 'mock', provider: 'Vaanam demo radar', updatedAt: new Date(nowMs).toISOString() },
  };

  const adapter = isLiveFlightsEnabled() ? createFlightAdapter(appConfig.flights.provider) : null;
  if (!adapter) {
    cachedResult = demo;
    return demo;
  }

  try {
    const { flights, applied } = await enrichWithLiveProvider(adapter, baseline, nowMs, todayISO());
    if (applied === 0) {
      const fallback: LiveFlightsResult = {
        flights: baseline,
        meta: {
          source: 'mock-fallback',
          provider: adapter.id,
          updatedAt: new Date(nowMs).toISOString(),
          notice: `${adapter.id} returned no matching flights — showing demo radar`,
        },
      };
      cachedResult = fallback;
      return fallback;
    }
    const live: LiveFlightsResult = {
      flights,
      meta: { source: 'live', provider: adapter.id, updatedAt: new Date(nowMs).toISOString() },
    };
    cachedResult = live;
    return live;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Provider unavailable';
    const fallback: LiveFlightsResult = {
      flights: baseline,
      meta: {
        source: 'mock-fallback',
        provider: adapter.id,
        updatedAt: new Date(nowMs).toISOString(),
        notice: `${adapter.id} unavailable (${message}) — showing demo radar`,
      },
    };
    cachedResult = fallback;
    return fallback;
  }
}

export function getInstantLiveFlights(nowMs = Date.now()): LiveFlight[] {
  return cachedResult?.flights ?? buildMockLiveFlights(nowMs);
}

export function clearFlightCache(): void {
  cachedResult = null;
}

export interface EffectiveFlightState {
  progress: number;
  etaSeconds: number;
  arrived: boolean;
}

/** Extrapolate a flight snapshot to `nowMs` so icons drift and ETAs tick in real time. */
export function effectiveFlightState(flight: LiveFlight, nowMs: number): EffectiveFlightState {
  const elapsedSec = Math.max(0, (nowMs - flight.sampledAt) / 1000);
  const totalSec = flight.durationMin * 60;
  const progress = Math.min(0.9995, flight.progress + elapsedSec / totalSec);
  const etaSeconds = Math.max(0, flight.etaSeconds - elapsedSec);
  return { progress, etaSeconds, arrived: etaSeconds <= 0 };
}

export function computeEtaSecondsFromProgress(flight: Pick<LiveFlight, 'progress' | 'durationMin'>): number {
  return Math.max(0, Math.round((1 - flight.progress) * flight.durationMin * 60));
}
