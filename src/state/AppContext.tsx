import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { addDays, startOfDay, toISODate, todayISO } from '../utils/dates';
import { labelForAirport } from '../services/airports/airportResolver';
import { getAirport } from '../data/airports';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  DEMO_WATCHED_ROUTES,
  createDemoAlerts,
  type NotificationSettings,
  type PriceAlert,
  type WatchedRoute,
  type WatchStatus,
} from '../data/mockAlerts';
import { getFareSnapshot, getInstantFareSnapshot } from '../services/fares/fareService';
import type { FareRequest, FareSnapshot } from '../services/fares/types';
import { getInstantLiveFlights, getLiveFlights } from '../services/flights/liveFlightsService';
import type { FlightSourceMeta, LiveFlight } from '../services/flights/types';
import type {
  MapLayerId,
  PersistentState,
  RouteSearchOptions,
  SearchFormState,
  TabId,
  ToastMessage,
} from './types';
import { isSupabaseConfigured, pullStateFromSupabase, pushStateToSupabase } from '../services/supabase/sync';

const STORAGE_KEY = 'vaanam.state.v2';
const VALID_TABS: TabId[] = ['search', 'prices', 'map', 'alerts'];
const VALID_LAYERS: MapLayerId[] = ['standard', 'minimal', 'terrain'];

function defaultDates(): { departDate: string; returnDate: string } {
  const today = startOfDay(new Date());
  return {
    departDate: toISODate(addDays(today, 7)),
    returnDate: toISODate(addDays(today, 14)),
  };
}

export function createInitialState(): PersistentState {
  const dates = defaultDates();
  return {
    tab: 'search',
    search: {
      tripType: 'round',
      fromQuery: 'Chennai, India',
      toQuery: 'London, UK',
      fromAirport: 'MAA',
      toAirport: 'LHR',
      departDate: dates.departDate,
      returnDate: dates.returnDate,
      passengers: 1,
      cabin: 'Economy',
    },
    selectedFlightId: 'AI129',
    mapLayer: 'standard',
    alerts: createDemoAlerts(new Date()),
    watched: DEMO_WATCHED_ROUTES,
    notifications: DEFAULT_NOTIFICATION_SETTINGS,
  };
}

function tabFromHash(): TabId | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  return VALID_TABS.includes(raw as TabId) ? (raw as TabId) : null;
}

function readPersistedState(): PersistentState {
  const base = createInitialState();
  if (typeof window === 'undefined') return base;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<PersistentState>;
    const today = todayISO();
    const search: SearchFormState = { ...base.search, ...(parsed.search ?? {}) };

    // Guard against stale / corrupted persisted values.
    if (!search.fromAirport || !getAirport(search.fromAirport)) {
      search.fromAirport = base.search.fromAirport;
      search.fromQuery = base.search.fromQuery;
    }
    if (!search.toAirport || !getAirport(search.toAirport)) {
      search.toAirport = base.search.toAirport;
      search.toQuery = base.search.toQuery;
    }
    if (!search.departDate || search.departDate < today) {
      const fresh = defaultDates();
      search.departDate = fresh.departDate;
      search.returnDate = fresh.returnDate;
    }
    if (!search.returnDate || search.returnDate <= search.departDate) {
      search.returnDate = toISODate(addDays(new Date(`${search.departDate}T12:00:00`), 7));
    }
    search.passengers = Math.min(9, Math.max(1, Number(search.passengers) || 1));
    if (!['Economy', 'Business', 'First'].includes(search.cabin)) search.cabin = 'Economy';
    if (!['round', 'oneway'].includes(search.tripType)) search.tripType = 'round';

    const tab = tabFromHash() ?? (VALID_TABS.includes(parsed.tab as TabId) ? (parsed.tab as TabId) : base.tab);
    const mapLayer = VALID_LAYERS.includes(parsed.mapLayer as MapLayerId) ? (parsed.mapLayer as MapLayerId) : base.mapLayer;
    const alerts = Array.isArray(parsed.alerts) && parsed.alerts.length > 0 ? (parsed.alerts as PriceAlert[]) : base.alerts;
    const watched = Array.isArray(parsed.watched) ? (parsed.watched as WatchedRoute[]) : base.watched;
    const notifications: NotificationSettings = { ...base.notifications, ...(parsed.notifications ?? {}) };

    return {
      tab,
      search,
      selectedFlightId: typeof parsed.selectedFlightId === 'string' ? parsed.selectedFlightId : base.selectedFlightId,
      mapLayer,
      alerts,
      watched,
      notifications,
    };
  } catch {
    return base;
  }
}

export function buildFareRequest(search: SearchFormState): FareRequest | null {
  if (!search.fromAirport || !search.toAirport) return null;
  return {
    origin: search.fromAirport,
    destination: search.toAirport,
    departDate: search.departDate,
    returnDate: search.tripType === 'round' ? search.returnDate : null,
    tripType: search.tripType,
    cabin: search.cabin,
    passengers: search.passengers,
  };
}

export interface AppContextValue {
  state: PersistentState;
  fare: FareSnapshot;
  fareRequest: FareRequest;
  flights: LiveFlight[];
  flightMeta: FlightSourceMeta;
  selectedFlight: LiveFlight;
  toast: ToastMessage | null;
  setTab: (tab: TabId) => void;
  updateSearch: (patch: Partial<SearchFormState>) => void;
  swapAirports: () => void;
  searchRoute: (originIata: string, destinationIata: string, options?: RouteSearchOptions) => void;
  selectFlight: (flightId: string) => void;
  openFlightOnMap: (flightId: string) => void;
  setMapLayer: (layer: MapLayerId) => void;
  markAlertRead: (alertId: string) => void;
  markAllAlertsRead: () => void;
  restoreAlerts: () => void;
  dismissAlert: (alertId: string) => void;
  toggleWatchStatus: (watchedId: string) => void;
  addWatchedRoute: (origin: string, destination: string, fareINR: number, status?: WatchStatus) => void;
  removeWatchedRoute: (watchedId: string) => void;
  setNotification: (key: keyof NotificationSettings, value: boolean) => void;
  resetDemoData: () => void;
  showToast: (message: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistentState>(readPersistedState);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<number | null>(null);

  const fareRequest = useMemo<FareRequest>(() => {
    return (
      buildFareRequest(state.search) ?? {
        origin: 'MAA',
        destination: 'LHR',
        departDate: state.search.departDate,
        returnDate: state.search.returnDate,
        tripType: state.search.tripType,
        cabin: state.search.cabin,
        passengers: state.search.passengers,
      }
    );
  }, [state.search]);

  const requestKey = `${fareRequest.origin}|${fareRequest.destination}|${fareRequest.departDate}|${fareRequest.returnDate ?? ''}|${fareRequest.tripType}|${fareRequest.cabin}|${fareRequest.passengers}`;

  const [fare, setFare] = useState<FareSnapshot>(() => {
    const instant = getInstantFareSnapshot(fareRequest);
    return instant;
  });

  // Refresh fares (instant for demo, async for live providers with graceful fallback).
  useEffect(() => {
    let cancelled = false;
    setFare(getInstantFareSnapshot(fareRequest));

    getFareSnapshot(fareRequest).then((next) => {
      if (!cancelled) setFare(next);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const [flights, setFlights] = useState<LiveFlight[]>(() => getInstantLiveFlights(Date.now()));
  const [flightMeta, setFlightMeta] = useState<FlightSourceMeta>({
    source: 'mock',
    provider: 'Vaanam demo radar',
    updatedAt: new Date().toISOString(),
  });

  useEffect(() => {
    let cancelled = false;
    getLiveFlights().then((result) => {
      if (cancelled) return;
      setFlights(result.flights);
      setFlightMeta(result.meta);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist core state across reloads.
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage can be unavailable in private / sandboxed contexts; state still works in memory.
    }
  }, [state]);

  // Optional Supabase cloud sync (no-op unless VITE_SUPABASE_* is configured and a user is signed in).
  const cloudHydratedRef = useRef(false);
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    void pullStateFromSupabase().then((remote) => {
      if (cancelled || !remote) return;
      cloudHydratedRef.current = true;
      setState((prev) => ({
        ...prev,
        ...remote,
        search: { ...prev.search, ...(remote.search ?? {}) },
        notifications: { ...prev.notifications, ...(remote.notifications ?? {}) },
      }));
    }).catch(() => {
      // Cloud sync is best-effort; local state remains authoritative.
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const timer = window.setTimeout(() => {
      void pushStateToSupabase({
        search: state.search,
        alerts: state.alerts,
        watched: state.watched,
        notifications: state.notifications,
        mapLayer: state.mapLayer,
      }).catch(() => {
        // best-effort
      });
    }, 900);
    return () => window.clearTimeout(timer);
  }, [state.search, state.alerts, state.watched, state.notifications, state.mapLayer]);

  // Keep tab in sync with the hash so browser back/forward and deep links work.
  useEffect(() => {
    const onHashChange = () => {
      const tab = tabFromHash();
      if (tab) setState((prev) => (prev.tab === tab ? prev : { ...prev, tab }));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const showToast = useCallback((message: string) => {
    const next: ToastMessage = { id: Date.now(), message };
    setToast(next);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => {
      setToast((current) => (current?.id === next.id ? null : current));
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const setTab = useCallback((tab: TabId) => {
    setState((prev) => (prev.tab === tab ? prev : { ...prev, tab }));
    const targetHash = `#/${tab}`;
    if (window.location.hash !== targetHash) {
      try {
        window.history.replaceState(null, '', targetHash);
      } catch {
        // Sandboxed previews may block history updates; in-memory navigation still works.
      }
    }
  }, []);

  const updateSearch = useCallback((patch: Partial<SearchFormState>) => {
    setState((prev) => ({ ...prev, search: { ...prev.search, ...patch } }));
  }, []);

  const swapAirports = useCallback(() => {
    setState((prev) => ({
      ...prev,
      search: {
        ...prev.search,
        fromQuery: prev.search.toQuery,
        toQuery: prev.search.fromQuery,
        fromAirport: prev.search.toAirport,
        toAirport: prev.search.fromAirport,
      },
    }));
  }, []);

  const searchRoute = useCallback(
    (originIata: string, destinationIata: string, options: RouteSearchOptions = {}) => {
      const origin = getAirport(originIata);
      const destination = getAirport(destinationIata);
      if (!origin || !destination) return;

      setState((prev) => {
        const today = todayISO();
        const depart = prev.search.departDate >= today ? prev.search.departDate : toISODate(addDays(startOfDay(new Date()), 7));
        const returnDate = prev.search.returnDate > depart ? prev.search.returnDate : toISODate(addDays(new Date(`${depart}T12:00:00`), 7));
        return {
          ...prev,
          tab: 'prices',
          search: {
            ...prev.search,
            fromAirport: origin.iata,
            toAirport: destination.iata,
            fromQuery: labelForAirport(origin),
            toQuery: labelForAirport(destination),
            departDate: depart,
            returnDate,
            cabin: options.cabin ?? prev.search.cabin,
            passengers: options.passengers ?? prev.search.passengers,
            tripType: options.tripType ?? prev.search.tripType,
          },
        };
      });
      try {
        window.history.replaceState(null, '', '#/prices');
      } catch {
        // ignore sandboxed history errors
      }
    },
    [],
  );

  const selectFlight = useCallback((flightId: string) => {
    setState((prev) => ({ ...prev, selectedFlightId: flightId }));
  }, []);

  const openFlightOnMap = useCallback((flightId: string) => {
    setState((prev) => ({ ...prev, selectedFlightId: flightId, tab: 'map' }));
    try {
      window.history.replaceState(null, '', '#/map');
    } catch {
      // ignore
    }
  }, []);

  const setMapLayer = useCallback((layer: MapLayerId) => {
    setState((prev) => ({ ...prev, mapLayer: layer }));
  }, []);

  const markAlertRead = useCallback((alertId: string) => {
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((alert) => (alert.id === alertId ? { ...alert, unread: false } : alert)),
    }));
  }, []);

  const markAllAlertsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((alert) => ({ ...alert, unread: false })),
    }));
  }, []);

  const restoreAlerts = useCallback(() => {
    setState((prev) => ({ ...prev, alerts: createDemoAlerts(new Date()) }));
  }, []);

  const dismissAlert = useCallback((alertId: string) => {
    setState((prev) => ({ ...prev, alerts: prev.alerts.filter((alert) => alert.id !== alertId) }));
  }, []);

  const toggleWatchStatus = useCallback((watchedId: string) => {
    setState((prev) => ({
      ...prev,
      watched: prev.watched.map((item) =>
        item.id === watchedId
          ? { ...item, status: item.status === 'watching' ? 'set-alert' : 'watching' }
          : item,
      ),
    }));
  }, []);

  const addWatchedRoute = useCallback(
    (origin: string, destination: string, fareINR: number, status: WatchStatus = 'watching'): void => {
      setState((prev) => {
        const existing = prev.watched.find((item) => item.origin === origin && item.destination === destination);
        if (existing) {
          return {
            ...prev,
            watched: prev.watched.map((item) =>
              item.id === existing.id ? { ...item, status, fareINR, cabin: prev.search.cabin, passengers: prev.search.passengers } : item,
            ),
          };
        }
        const next: WatchedRoute = {
          id: `watch-${origin.toLowerCase()}-${destination.toLowerCase()}`,
          origin,
          destination,
          fareINR,
          status,
          trendPct: -1.8,
          note: 'Tracking 14-day forecast',
          cabin: prev.search.cabin,
          passengers: prev.search.passengers,
        };
        return { ...prev, watched: [next, ...prev.watched] };
      });
    },
    [],
  );

  const removeWatchedRoute = useCallback((watchedId: string) => {
    setState((prev) => ({ ...prev, watched: prev.watched.filter((item) => item.id !== watchedId) }));
  }, []);

  const setNotification = useCallback((key: keyof NotificationSettings, value: boolean) => {
    setState((prev) => ({ ...prev, notifications: { ...prev.notifications, [key]: value } }));
  }, []);

  const resetDemoData = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setState(createInitialState());
    try {
      window.history.replaceState(null, '', '#/search');
    } catch {
      // ignore
    }
  }, []);

  const selectedFlight = useMemo(() => {
    return flights.find((flight) => flight.id === state.selectedFlightId) ?? flights[0];
  }, [flights, state.selectedFlightId]);

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      fare,
      fareRequest,
      flights,
      flightMeta,
      selectedFlight,
      toast,
      setTab,
      updateSearch,
      swapAirports,
      searchRoute,
      selectFlight,
      openFlightOnMap,
      setMapLayer,
      markAlertRead,
      markAllAlertsRead,
      restoreAlerts,
      dismissAlert,
      toggleWatchStatus,
      addWatchedRoute,
      removeWatchedRoute,
      setNotification,
      resetDemoData,
      showToast,
    }),
    [
      state,
      fare,
      fareRequest,
      flights,
      flightMeta,
      selectedFlight,
      toast,
      setTab,
      updateSearch,
      swapAirports,
      searchRoute,
      selectFlight,
      openFlightOnMap,
      setMapLayer,
      markAlertRead,
      markAllAlertsRead,
      restoreAlerts,
      dismissAlert,
      toggleWatchStatus,
      addWatchedRoute,
      removeWatchedRoute,
      setNotification,
      resetDemoData,
      showToast,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside <AppProvider>');
  return context;
}
