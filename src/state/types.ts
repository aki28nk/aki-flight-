import type { CabinClass, TripType } from '../services/fares/types';
import type { NotificationSettings, PriceAlert, WatchedRoute } from '../data/mockAlerts';

export type TabId = 'search' | 'prices' | 'map' | 'alerts';
export type MapLayerId = 'standard' | 'minimal' | 'terrain';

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
}

export interface PersistentState {
  tab: TabId;
  search: SearchFormState;
  selectedFlightId: string;
  mapLayer: MapLayerId;
  alerts: PriceAlert[];
  watched: WatchedRoute[];
  notifications: NotificationSettings;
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
