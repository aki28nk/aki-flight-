import type { CabinClass, TripType } from '../services/fares/types';
import type { NotificationSettings, PriceAlert, WatchedRoute } from '../data/mockAlerts';
import type { CurrencyCode } from '../services/currency/currencyService';

export type TabId = 'search' | 'prices' | 'map' | 'alerts' | 'settings';
export type MapLayerId = 'standard' | 'satellite';

export interface ExpenseEntry {
  id: string;
  label: string;
  amountINR: number;
  category: 'flight' | 'hotel' | 'food' | 'transport' | 'other';
  createdAt: string;
}

export interface SearchFormState {
  tripType: TripType;
  fromQuery: string;
  toQuery: string;
  fromAirport: string | null;
  toAirport: string | null;
  departDate: string;
  returnDate: string;
  passengers: number;
  cabin: CabinClass;
  stops: 'any' | 'nonstop' | '1stop';
}

export interface PersistentState {
  tab: TabId;
  search: SearchFormState;
  selectedFlightId: string | null;
  mapLayer: MapLayerId;
  alerts: PriceAlert[];
  watched: WatchedRoute[];
  notifications: NotificationSettings;
  currency: CurrencyCode;
  expenses: ExpenseEntry[];
  hasSeenIntro: boolean;
}

export interface ToastMessage {
  id: number;
  message: string;
}

export interface RouteSearchOptions {
  cabin?: CabinClass;
  passengers?: number;
  tripType?: TripType;
}
