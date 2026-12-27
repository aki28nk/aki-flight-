import { appConfig, isLiveFlightsEnabled } from '../config';
import { todayISO } from '../../utils/dates';
import { createFlightAdapter } from './providers';
import type { FlightAdapter, FlightLookup, LiveFlight, LiveFlightPatch, LiveFlightsResult } from './types';
import { fetchLiveAircraft } from '../opensky/openSkyService';
import { fetchAdsbLiveFlights } from './adsbService';

const LIVE_LOOKUPS: FlightLookup[] = [];

let cachedResult: LiveFlightsResult | null = null;
let cacheAt = 0;
const TTL = 60_000;

function applyPatch(flight: LiveFlight, patch: LiveFlightPatch, nowMs: number): LiveFlight {
  const progress = patch.progress ?? flight.progress;
  const durationSec = flight.durationMin * 60;
  const etaSeconds = patch.etaSeconds !== undefined ? Math.max(0, patch.etaSeconds) : Math.max(0, Math.round((1 - progress) * durationSec));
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

async function enrichWithLiveProvider(adapter: FlightAdapter, baseline: LiveFlight[], nowMs: number, isoDate: string): Promise<{ flights: LiveFlight[]; applied: number }> {
  if (LIVE_LOOKUPS.length === 0) return { flights: baseline, applied: 0 };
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

export async function getLiveFlights(options: { force?: boolean; now?: number } = {}): Promise<LiveFlightsResult> {
  const nowMs = options.now ?? Date.now();
  if (!options.force && cachedResult && nowMs - cacheAt < TTL) return cachedResult;

  // Primary real source: keyless community ADS-B with ADSBDB callsign routes.
  try {
    const { flights, provider, notice } = await fetchAdsbLiveFlights(nowMs);
    if (flights.length > 0) {
      const result: LiveFlightsResult = {
        flights,
        meta: { source: 'live', provider, updatedAt: new Date(nowMs).toISOString(), notice },
      };
      cachedResult = result;
      cacheAt = nowMs;
      return result;
    }
  } catch {
    // try OpenSky / self-hosted proxy next
  }

  // Secondary real source: OpenSky via Vaanam proxy or direct WebView request.
  try {
    const { flights, provider } = await fetchLiveAircraft();
    if (flights.length > 0) {
      const result: LiveFlightsResult = {
        flights,
        meta: {
          source: 'live',
          provider,
          updatedAt: new Date(nowMs).toISOString(),
          notice: 'Live positions · origin/destination inferred when no route lookup is available',
        },
      };
      cachedResult = result;
      cacheAt = nowMs;
      return result;
    }
  } catch {
    // fall through to configured provider / empty
  }

  const adapter = isLiveFlightsEnabled() ? createFlightAdapter(appConfig.flights.provider) : null;
  if (adapter) {
    try {
      const { flights, applied } = await enrichWithLiveProvider(adapter, [], nowMs, todayISO());
      if (applied > 0) {
        const result: LiveFlightsResult = { flights, meta: { source: 'live', provider: adapter.id, updatedAt: new Date(nowMs).toISOString() } };
        cachedResult = result;
        cacheAt = nowMs;
        return result;
      }
    } catch {
      // ignore
    }
  }

  const empty: LiveFlightsResult = {
    flights: [],
    meta: { source: 'mock', provider: 'No live source available', updatedAt: new Date(nowMs).toISOString(), notice: 'Live flight feed unavailable right now.' },
  };
  cachedResult = empty;
  cacheAt = nowMs;
  return empty;
}

export function getInstantLiveFlights(_nowMs = Date.now()): LiveFlight[] {
  return cachedResult?.flights ?? [];
}

export function clearFlightCache(): void {
  cachedResult = null;
  cacheAt = 0;
}

export interface EffectiveFlightState { progress: number; etaSeconds: number; arrived: boolean; }

export function effectiveFlightState(flight: LiveFlight, nowMs: number): EffectiveFlightState {
  const elapsedSec = Math.max(0, (nowMs - flight.sampledAt) / 1000);
  const totalSec = Math.max(1, flight.durationMin * 60);
  const progress = Math.min(0.9995, flight.progress + elapsedSec / totalSec);
  const etaSeconds = Math.max(0, flight.etaSeconds - elapsedSec);
  return { progress, etaSeconds, arrived: etaSeconds <= 0 };
}

export function computeEtaSecondsFromProgress(flight: Pick<LiveFlight, 'progress' | 'durationMin'>): number {
  return Math.max(0, Math.round((1 - flight.progress) * flight.durationMin * 60));
}
