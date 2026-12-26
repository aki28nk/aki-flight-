import { useEffect, useState, type ComponentType } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { AppProvider, useApp } from './state/AppContext';
import type { TabId } from './state/types';
import { BottomNav } from './components/BottomNav';
import { Toast } from './components/Toast';
import { SearchScreen } from './screens/SearchScreen';
import { PricesScreen } from './screens/PricesScreen';
import { MapScreen } from './screens/MapScreen';
import { AlertsScreen } from './screens/AlertsScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { IntroScreen } from './components/IntroScreen';
import { SplashOverlay } from './components/SplashOverlay';
import { isNativeAndroid, showLiveTrackingNotification, updateHomeWidget } from './services/native/vaanamNative';
import { effectiveFlightState } from './services/flights/liveFlightsService';

const SCREENS: Record<TabId, ComponentType> = {
  search: SearchScreen,
  prices: PricesScreen,
  map: MapScreen,
  alerts: AlertsScreen,
  settings: SettingsScreen,
};

function AppShell() {
  const { state, completeIntro, selectedFlight } = useApp();
  const tab = state.tab;
  const Screen = SCREENS[tab];
  const [splash, setSplash] = useState(() => !import.meta.env.TEST);

  useEffect(() => {
    if (import.meta.env.TEST) return;
    const t = window.setTimeout(() => setSplash(false), 1500);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!window.location.hash) {
      try { window.history.replaceState(null, '', `#/${tab}`); } catch { /* ignore */ }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Native Android: home widget + live tracking notification
  useEffect(() => {
    if (!isNativeAndroid()) return;
    const now = Date.now();
    const flight = selectedFlight;
    const route = flight
      ? `${flight.origin} → ${flight.destination}`
      : (state.search.fromAirport && state.search.toAirport ? `${state.search.fromAirport} → ${state.search.toAirport}` : 'No route selected');
    const price = flight
      ? `${flight.flightNumber} · ${flight.status.toUpperCase()}`
      : (state.search.fromAirport && state.search.toAirport ? 'Route ready' : 'Open Vaanam to track flights');
    const status = flight
      ? (() => {
          const eff = effectiveFlightState(flight, now);
          const pct = Math.round(Math.min(1, Math.max(0, eff.progress)) * 100);
          const eta = Math.max(0, Math.round(eff.etaSeconds / 60));
          return `${flight.airlineName} · ${pct}% · ETA ${Math.floor(eta / 60)}h ${eta % 60}m`;
        })()
      : (state.search.fromAirport && state.search.toAirport ? `${state.search.fromAirport} to ${state.search.toAirport} · tap to view fares` : 'Tap to search fares and track live flights');
    void updateHomeWidget({ route, price, status, updated: `Updated ${new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` });

    if (flight && state.notifications.liveActivities) {
      void showLiveTrackingNotification(`Tracking ${flight.flightNumber}`, `${flight.origin} → ${flight.destination} · ${flight.status.toUpperCase()}`, status);
    }
  }, [selectedFlight, state.search.fromAirport, state.search.toAirport, state.notifications.liveActivities]);

  // Auto-update: check for new SW version periodically
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const check = async () => {
      try { const reg = await navigator.serviceWorker.getRegistration(); await reg?.update(); } catch { /* ignore */ }
    };
    const id = window.setInterval(check, 60_000);
    window.addEventListener('focus', check);
    return () => { window.clearInterval(id); window.removeEventListener('focus', check); };
  }, []);

  return (
    <div className="app-viewport">
      <div className="app-frame" data-tab={tab}>
        <SplashOverlay show={splash} />
        {!state.hasSeenIntro && !splash ? (
          <IntroScreen onDone={completeIntro} />
        ) : (
          <>
            <main className="app-stage" aria-label="Vaanam flight tracker">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={tab} className="screen-stage" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ type: 'spring', stiffness: 460, damping: 38, mass: 0.8 }}>
                  <Screen />
                </motion.div>
              </AnimatePresence>
            </main>
            {tab !== 'settings' && <BottomNav />}
            <Toast />
          </>
        )}
        <div id="sheet-root" className="sheet-root" />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <AppShell />
      </AppProvider>
    </MotionConfig>
  );
}
