import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { addDays, startOfDay, toISODate, todayISO } from '../utils/dates';
import { labelForAirport } from '../services/airports/airportResolver';
import { getAirport } from '../data/airports';
import { DEFAULT_NOTIFICATION_SETTINGS, type NotificationSettings, type PriceAlert, type WatchedRoute, type WatchStatus } from '../data/mockAlerts';
import { getFareSnapshot, getInstantFareSnapshot } from '../services/fares/fareService';
import type { FareRequest, FareSnapshot } from '../services/fares/types';
import { getInstantLiveFlights, getLiveFlights } from '../services/flights/liveFlightsService';
import type { FlightSourceMeta, LiveFlight } from '../services/flights/types';
import type { MapLayerId, PersistentState, RouteSearchOptions, SearchFormState, TabId, ToastMessage, ExpenseEntry } from './types';
import { isSupabaseConfigured, pullStateFromSupabase, pushStateToSupabase } from '../services/supabase/sync';
import { fallbackRates, getRates, type CurrencyCode } from '../services/currency/currencyService';

const STORAGE_KEY = 'vaanam.state.v3';
const VALID_TABS: TabId[] = ['search', 'prices', 'map', 'alerts', 'settings'];
const VALID_LAYERS: MapLayerId[] = ['standard', 'satellite'];

function defaultDates(): { departDate: string; returnDate: string } {
  const today = startOfDay(new Date());
  return { departDate: toISODate(addDays(today, 7)), returnDate: toISODate(addDays(today, 14)) };
}

export function createInitialState(): PersistentState {
  const dates = defaultDates();
  return {
    tab: 'search',
    search: {
      tripType: 'round',
      fromQuery: '',
      toQuery: '',
      fromAirport: null,
      toAirport: null,
      departDate: dates.departDate,
      returnDate: dates.returnDate,
      passengers: 1,
      cabin: 'Economy',
      stops: 'any',
    },
    selectedFlightId: null,
    mapLayer: 'standard',
    alerts: [],
    watched: [],
    notifications: DEFAULT_NOTIFICATION_SETTINGS,
    currency: 'INR',
    expenses: [],
    hasSeenIntro: false,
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
    if (!raw) {
      const tab = tabFromHash();
      return tab ? { ...base, tab } : base;
    }
    const parsed = JSON.parse(raw) as Partial<PersistentState>;
    const today = todayISO();
    const search: SearchFormState = { ...base.search, ...(parsed.search ?? {}) };
    if (!search.fromAirport || !getAirport(search.fromAirport)) { search.fromAirport = null; search.fromQuery = ''; }
    if (!search.toAirport || !getAirport(search.toAirport)) { search.toAirport = null; search.toQuery = ''; }
    if (!search.departDate || search.departDate < today) { const fresh = defaultDates(); search.departDate = fresh.departDate; search.returnDate = fresh.returnDate; }
    if (!search.returnDate || search.returnDate <= search.departDate) search.returnDate = toISODate(addDays(new Date(`${search.departDate}T12:00:00`), 7));
    search.passengers = Math.min(9, Math.max(1, Number(search.passengers) || 1));
    if (!['Economy', 'Business', 'First'].includes(search.cabin)) search.cabin = 'Economy';
    if (!['round', 'oneway'].includes(search.tripType)) search.tripType = 'round';
    if (!['any', 'nonstop', '1stop'].includes(search.stops)) search.stops = 'any';
    const tab = tabFromHash() ?? (VALID_TABS.includes(parsed.tab as TabId) ? (parsed.tab as TabId) : base.tab);
    const mapLayer = VALID_LAYERS.includes(parsed.mapLayer as MapLayerId) ? (parsed.mapLayer as MapLayerId) : base.mapLayer;
    const alerts = Array.isArray(parsed.alerts) ? (parsed.alerts as PriceAlert[]) : [];
    const watched = Array.isArray(parsed.watched) ? (parsed.watched as WatchedRoute[]) : [];
    const notifications: NotificationSettings = { ...base.notifications, ...(parsed.notifications ?? {}) };
    const expenses = Array.isArray(parsed.expenses) ? (parsed.expenses as ExpenseEntry[]) : [];
    const currency = (['INR','USD','EUR','GBP','AED','SGD'] as string[]).includes(String(parsed.currency)) ? (parsed.currency as CurrencyCode) : 'INR';
    return {
      tab,
      search,
      selectedFlightId: typeof parsed.selectedFlightId === 'string' ? parsed.selectedFlightId : null,
      mapLayer,
      alerts,
      watched,
      notifications,
      currency,
      expenses,
      hasSeenIntro: Boolean(parsed.hasSeenIntro),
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
    stops: search.stops,
  };
}

export interface AppContextValue {
  state: PersistentState;
  fare: FareSnapshot | null;
  fareRequest: FareRequest | null;
  flights: LiveFlight[];
  flightMeta: FlightSourceMeta;
  selectedFlight: LiveFlight | null;
  toast: ToastMessage | null;
  rates: Record<CurrencyCode, number>;
  setTab: (tab: TabId) => void;
  updateSearch: (patch: Partial<SearchFormState>) => void;
  swapAirports: () => void;
  searchRoute: (originIata: string, destinationIata: string, options?: RouteSearchOptions) => void;
  selectFlight: (flightId: string | null) => void;
  openFlightOnMap: (flightId: string) => void;
  setMapLayer: (layer: MapLayerId) => void;
  markAlertRead: (alertId: string) => void;
  markAllAlertsRead: () => void;
  dismissAlert: (alertId: string) => void;
  toggleWatchStatus: (watchedId: string) => void;
  addWatchedRoute: (origin: string, destination: string, fareINR: number, status?: WatchStatus) => void;
  removeWatchedRoute: (watchedId: string) => void;
  setNotification: (key: keyof NotificationSettings, value: boolean) => void;
  resetAppData: () => void;
  showToast: (message: string) => void;
  setCurrency: (currency: CurrencyCode) => void;
  addExpense: (entry: Omit<ExpenseEntry, 'id' | 'createdAt'>) => void;
  removeExpense: (id: string) => void;
  completeIntro: () => void;
  refreshFlights: (force?: boolean) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistentState>(readPersistedState);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<number | null>(null);
  const [rates, setRates] = useState<Record<CurrencyCode, number>>(fallbackRates());

  useEffect(() => { void getRates().then(setRates); }, []);

  const fareRequest = useMemo<FareRequest | null>(() => buildFareRequest(state.search), [state.search]);
  const requestKey = fareRequest
    ? `${fareRequest.origin}|${fareRequest.destination}|${fareRequest.departDate}|${fareRequest.returnDate ?? ''}|${fareRequest.tripType}|${fareRequest.cabin}|${fareRequest.passengers}|${fareRequest.stops}`
    : 'none';

  const [fare, setFare] = useState<FareSnapshot | null>(() => (fareRequest ? getInstantFareSnapshot(fareRequest) : null));

  useEffect(() => {
    let cancelled = false;
    if (!fareRequest) { setFare(null); return; }
    setFare(getInstantFareSnapshot(fareRequest));
    getFareSnapshot(fareRequest).then((next) => { if (!cancelled) setFare(next); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const [flights, setFlights] = useState<LiveFlight[]>(() => getInstantLiveFlights(Date.now()));
  const [flightMeta, setFlightMeta] = useState<FlightSourceMeta>({ source: 'mock', provider: 'Loading live flights…', updatedAt: new Date().toISOString() });

  const refreshFlights = useCallback(async (force = false) => {
    const result = await getLiveFlights({ force });
    setFlights(result.flights);
    setFlightMeta(result.meta);
  }, []);

  useEffect(() => {
    void refreshFlights(true);
    const id = window.setInterval(() => { void refreshFlights(false); }, 30000);
    return () => window.clearInterval(id);
  }, [refreshFlights]);

  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* ignore */ }
  }, [state]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    void pullStateFromSupabase().then((remote) => {
      if (cancelled || !remote) return;
      setState((prev) => ({ ...prev, ...remote, search: { ...prev.search, ...(remote.search ?? {}) }, notifications: { ...prev.notifications, ...(remote.notifications ?? {}) } }));
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const timer = window.setTimeout(() => {
      void pushStateToSupabase({ search: state.search, alerts: state.alerts, watched: state.watched, notifications: state.notifications, mapLayer: state.mapLayer }).catch(() => {});
    }, 900);
    return () => window.clearTimeout(timer);
  }, [state.search, state.alerts, state.watched, state.notifications, state.mapLayer]);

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
    toastTimer.current = window.setTimeout(() => { setToast((current) => (current?.id === next.id ? null : current)); }, 2600);
  }, []);

  useEffect(() => () => { if (toastTimer.current) window.clearTimeout(toastTimer.current); }, []);

  const setTab = useCallback((tab: TabId) => {
    setState((prev) => (prev.tab === tab ? prev : { ...prev, tab }));
    const targetHash = `#/${tab}`;
    if (window.location.hash !== targetHash) {
      try { window.history.replaceState(null, '', targetHash); } catch { /* ignore */ }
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

  const searchRoute = useCallback((originIata: string, destinationIata: string, options?: RouteSearchOptions) => {
    setState((prev) => ({
      ...prev,
      tab: 'prices',
      search: {
        ...prev.search,
        fromAirport: originIata,
        toAirport: destinationIata,
        fromQuery: getAirport(originIata) ? labelForAirport(getAirport(originIata)!) : originIata,
        toQuery: getAirport(destinationIata) ? labelForAirport(getAirport(destinationIata)!) : destinationIata,
        ...(options?.cabin ? { cabin: options.cabin } : {}),
        ...(options?.passengers ? { passengers: options.passengers } : {}),
        ...(options?.tripType ? { tripType: options.tripType } : {}),
      },
    }));
    try { window.history.replaceState(null, '', '#/prices'); } catch { /* ignore */ }
  }, []);

  const selectFlight = useCallback((flightId: string | null) => {
    setState((prev) => ({ ...prev, selectedFlightId: flightId }));
  }, []);

  const openFlightOnMap = useCallback((flightId: string) => {
    setState((prev) => ({ ...prev, selectedFlightId: flightId, tab: 'map' }));
    try { window.history.replaceState(null, '', '#/map'); } catch { /* ignore */ }
  }, []);

  const setMapLayer = useCallback((layer: MapLayerId) => { setState((prev) => ({ ...prev, mapLayer: layer })); }, []);
  const markAlertRead = useCallback((alertId: string) => { setState((prev) => ({ ...prev, alerts: prev.alerts.map((a) => a.id === alertId ? { ...a, unread: false } : a) })); }, []);
  const markAllAlertsRead = useCallback(() => { setState((prev) => ({ ...prev, alerts: prev.alerts.map((a) => ({ ...a, unread: false })) })); }, []);
  const dismissAlert = useCallback((alertId: string) => { setState((prev) => ({ ...prev, alerts: prev.alerts.filter((a) => a.id !== alertId) })); }, []);

  const toggleWatchStatus = useCallback((watchedId: string) => {
    setState((prev) => ({ ...prev, watched: prev.watched.map((item) => item.id === watchedId ? { ...item, status: item.status === 'watching' ? 'set-alert' : 'watching' } : item) }));
  }, []);

  const addWatchedRoute = useCallback((origin: string, destination: string, fareINR: number, status: WatchStatus = 'watching') => {
    setState((prev) => {
      const exists = prev.watched.some((w) => w.origin === origin && w.destination === destination);
      if (exists) return prev;
      const item: WatchedRoute = { id: `watch-${origin}-${destination}-${Date.now()}`, origin, destination, fareINR, status, trendPct: 0, note: 'Watching live prices', cabin: prev.search.cabin, passengers: prev.search.passengers };
      const alert: PriceAlert = { id: `alert-watch-${Date.now()}`, kind: 'info', origin, destination, headline: `Watching ${origin} → ${destination}`, detail: `We'll keep this route in your alerts. Current estimate ${fareINR.toLocaleString('en-IN')} INR.`, createdAt: new Date().toISOString(), unread: true };
      return { ...prev, watched: [item, ...prev.watched], alerts: [alert, ...prev.alerts].slice(0, 30) };
    });
  }, []);

  const removeWatchedRoute = useCallback((watchedId: string) => {
    setState((prev) => ({ ...prev, watched: prev.watched.filter((w) => w.id !== watchedId) }));
  }, []);

  const setNotification = useCallback((key: keyof NotificationSettings, value: boolean) => {
    setState((prev) => ({ ...prev, notifications: { ...prev.notifications, [key]: value } }));
  }, []);

  const resetAppData = useCallback(() => {
    const fresh = createInitialState();
    setState((prev) => ({ ...fresh, hasSeenIntro: prev.hasSeenIntro, currency: prev.currency }));
  }, []);

  const setCurrency = useCallback((currency: CurrencyCode) => { setState((prev) => ({ ...prev, currency })); }, []);

  const addExpense = useCallback((entry: Omit<ExpenseEntry, 'id' | 'createdAt'>) => {
    setState((prev) => ({ ...prev, expenses: [{ id: `exp-${Date.now()}-${Math.random().toString(36).slice(2,7)}`, createdAt: new Date().toISOString(), ...entry }, ...prev.expenses].slice(0, 100) }));
  }, []);
  const removeExpense = useCallback((id: string) => { setState((prev) => ({ ...prev, expenses: prev.expenses.filter((e) => e.id !== id) })); }, []);
  const completeIntro = useCallback(() => { setState((prev) => ({ ...prev, hasSeenIntro: true, tab: 'search' })); try { window.history.replaceState(null,'','#/search'); } catch {} }, []);

  const selectedFlight = useMemo(() => flights.find((f) => f.id === state.selectedFlightId) ?? flights[0] ?? null, [flights, state.selectedFlightId]);

  const value = useMemo<AppContextValue>(() => ({
    state, fare, fareRequest, flights, flightMeta, selectedFlight, toast, rates,
    setTab, updateSearch, swapAirports, searchRoute, selectFlight, openFlightOnMap, setMapLayer,
    markAlertRead, markAllAlertsRead, dismissAlert, toggleWatchStatus, addWatchedRoute, removeWatchedRoute,
    setNotification, resetAppData, showToast, setCurrency, addExpense, removeExpense, completeIntro, refreshFlights,
  }), [state, fare, fareRequest, flights, flightMeta, selectedFlight, toast, rates, setTab, updateSearch, swapAirports, searchRoute, selectFlight, openFlightOnMap, setMapLayer, markAlertRead, markAllAlertsRead, dismissAlert, toggleWatchStatus, addWatchedRoute, removeWatchedRoute, setNotification, resetAppData, showToast, setCurrency, addExpense, removeExpense, completeIntro, refreshFlights]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
