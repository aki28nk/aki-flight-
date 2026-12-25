import { motion } from 'framer-motion';
import { useApp } from '../state/AppContext';
import type { TabId } from '../state/types';
import { Icon, type IconName } from './Icon';

const NAV_ITEMS: { id: TabId; label: string; icon: IconName }[] = [
  { id: 'search', label: 'Search', icon: 'search' },
  { id: 'prices', label: 'Prices', icon: 'prices' },
  { id: 'map', label: 'Live Map', icon: 'map' },
  { id: 'alerts', label: 'Alerts', icon: 'bell' },
];

const NAV_SPRING = { type: 'spring' as const, stiffness: 480, damping: 36, mass: 0.75 };

export function BottomNav() {
  const { state, setTab } = useApp();
  const unreadCount = state.alerts.filter((alert) => alert.unread).length;

  return (
    <nav className="bottom-nav" aria-label="Primary navigation">
      {NAV_ITEMS.map((item) => {
        const active = state.tab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={`bottom-nav__item ${active ? 'is-active' : ''}`}
            aria-current={active ? 'page' : undefined}
            aria-label={item.id === 'alerts' && unreadCount > 0 ? `Alerts, ${unreadCount} unread` : item.label}
            onClick={() => setTab(item.id)}
          >
            {active && (
              <motion.span
                layoutId="bottom-nav-active"
                className="bottom-nav__active"
                transition={NAV_SPRING}
              />
            )}
            <span className="bottom-nav__icon">
              <Icon name={item.icon} size={20} strokeWidth={active ? 1.95 : 1.65} />
              {item.id === 'alerts' && unreadCount > 0 && (
                <span className="bottom-nav__badge" aria-hidden="true">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </span>
            <span className="bottom-nav__label">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
