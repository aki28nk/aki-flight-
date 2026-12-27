import type { AirlineLogoKey } from '../../data/airlineLogos';

export type FlightStatus = 'enroute' | 'delayed' | 'scheduled' | 'landed';

export interface LiveFlight {
  /** Compact id without spaces, e.g. "AI129" */
  id: string;
  airlineName: string;
  airlineCode: string;
  logo: AirlineLogoKey;
  /** e.g. "AI 129" */
  flightNumber: string;
  callsign: string;
  origin: string;
  destination: string;
  aircraft: string;
  altitudeFt: number;
  speedKts: number;
  /** 0–1 portion of the great-circle route already flown */
  progress: number;
  durationMin: number;
  /** Remaining time in seconds at `sampledAt` */
  etaSeconds: number;
  status: FlightStatus;
  delayMin?: number;
  terminal: string;
  gate: string;
  departTime: string;
  arriveTime: string;
  /** Epoch ms when the snapshot was taken; lets the UI extrapolate live motion. */
  sampledAt: number;
  /** Present for ADS-B sourced flights: real observed position and heading. */
  lat?: number;
  lon?: number;
  trackDeg?: number;
  /** True when origin/destination came from a callsign route database, not a heuristic. */
  routeVerified?: boolean;
}

export interface LiveFlightsResult {
  flights: LiveFlight[];
  meta: FlightSourceMeta;
}

export interface FlightSourceMeta {
  source: 'mock' | 'live' | 'mock-fallback';
  provider: string;
  updatedAt: string;
  notice?: string;
}

/** Partial telemetry returned by a live provider; missing fields keep the demo value. */
export interface LiveFlightPatch {
  flightNumber: string;
  origin?: string;
  destination?: string;
  aircraft?: string;
  altitudeFt?: number;
  speedKts?: number;
  progress?: number;
  etaSeconds?: number;
  status?: FlightStatus;
  delayMin?: number;
  terminal?: string;
  gate?: string;
  departTime?: string;
  arriveTime?: string;
}

export interface FlightLookup {
  /** e.g. "AI 129" */
  flightNumber: string;
  /** e.g. "AIC129" */
  callsign: string;
  origin: string;
  destination: string;
}

export interface FlightAdapter {
  id: string;
  fetchFlight(flight: FlightLookup, isoDate: string): Promise<LiveFlightPatch | null>;
}

export const LIVE_ACTIVITY_TOTAL_SECONDS = 36_000;
export const LIVE_ACTIVITY_START_REMAINING_SECONDS = 11_520; // 3H 12M
