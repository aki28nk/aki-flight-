import type { AirlineLogoKey } from '../../data/airlineLogos';

export type CabinClass = 'Economy' | 'Business' | 'First';
export type TripType = 'round' | 'oneway';

export interface ForecastDay {
  /** ISO date (YYYY-MM-DD) */
  date: string;
  price: number;
  isCheapest: boolean;
  /** True when the price is interpolated rather than directly observed. */
  estimated?: boolean;
}

export interface AirlineOffer {
  id: string;
  airlineCode: string;
  airlineName: string;
  logo: AirlineLogoKey;
  /** e.g. "AI 129" */
  flightNumber: string;
  origin: string;
  destination: string;
  stops: number;
  via?: string;
  durationMin: number;
  departTime: string;
  arriveTime: string;
  arriveDayOffset: number;
  aircraft: string;
  price: number;
  currency: 'INR';
  onTimePct: number;
  baggage: string;
  co2Kg: number;
  tag?: 'CHEAPEST' | 'FASTEST';
  /** Direct booking/checkout link when the live provider supplies one. */
  bookingUrl?: string;
  /** True when the fare was verified against live availability. */
  priceVerified?: boolean;
}

export interface FareRequest {
  origin: string;
  destination: string;
  departDate: string;
  returnDate?: string | null;
  tripType: TripType;
  cabin: CabinClass;
  passengers: number;
  stops: 'any' | 'nonstop' | '1stop';
}

export interface FareSnapshot {
  origin: string;
  destination: string;
  originCity: string;
  destinationCity: string;
  cabin: CabinClass;
  passengers: number;
  departDate: string;
  returnDate?: string | null;
  tripType: TripType;
  currency: 'INR';
  usdRate: number;
  currentFare: number;
  currentFareUsd: number;
  badge: string;
  forecast: ForecastDay[];
  cheapestDay: ForecastDay;
  averageFare: number;
  airlines: AirlineOffer[];
  distanceKm: number;
  meta: FareSourceMeta;
}

export interface FareSourceMeta {
  source: 'mock' | 'live' | 'mock-fallback';
  provider: string;
  updatedAt: string;
  notice?: string;
}

export interface LiveFareResult {
  currentFare: number;
  airlines: AirlineOffer[];
  /** Optional observed daily prices keyed by ISO date. */
  forecastPrices?: Record<string, number>;
  /** Honest label shown in the UI for the live source. */
  sourceLabel?: string;
  /** Data freshness / verification caveat shown to the user. */
  notice?: string;
}
