import { useEffect, type ComponentType } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { AppProvider, useApp } from './state/AppContext';
import type { TabId } from './state/types';
import { BottomNav } from './components/BottomNav';
import { Toast } from './components/Toast';
import { SearchScreen } from './screens/SearchScreen';
import { PricesScreen } from './screens/PricesScreen';
import { MapScreen } from './screens/MapScreen';
import { AlertsScreen } from './screens/AlertsScreen';

const SCREENS: Record<TabId, ComponentType> = {
  search: SearchScreen,
  prices: PricesScreen,
  map: MapScreen,
  alerts: AlertsScreen,
};

const SCREEN_VARIANTS = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
};

const SCREEN_SPRING = { type: 'spring' as const, stiffness: 460, damping: 38, mass: 0.8 };

function AppShell() {
  const { state } = useApp();
  const tab = state.tab;
  const Screen = SCREENS[tab];

  // Reflect the active tab in the URL hash on first load (deep-linkable tabs).
  useEffect(() => {
    const target = `#/${tab}`;
    if (!window.location.hash) {
      try {
        window.history.replaceState(null, '', target);
      } catch {
        // Sandboxed previews can block history updates; tabs still work in memory.
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="app-viewport">
      <div className="app-frame" data-tab={tab}>
        <main className="app-stage" aria-label="Vaanam flight tracker">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              className="screen-stage"
              variants={SCREEN_VARIANTS}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={SCREEN_SPRING}
            >
              <Screen />
            </motion.div>
          </AnimatePresence>
        </main>
        <BottomNav />
        <Toast />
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
