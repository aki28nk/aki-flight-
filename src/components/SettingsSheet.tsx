import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppContext';
import { NOTIFICATION_COPY } from '../data/mockAlerts';
import { appConfig, dataSourceSummary, isLiveFaresEnabled, isLiveFlightsEnabled } from '../services/config';
import { Sheet } from './Sheet';
import { Toggle } from './Toggle';
import { Icon } from './Icon';

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsSheet({ open, onClose }: SettingsSheetProps) {
  const { state, setNotification, resetDemoData, showToast } = useApp();
  const [confirmingReset, setConfirmingReset] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) setConfirmingReset(false);
  }, [open]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const isLiveMode = appConfig.dataMode === 'live';
  const flightsLive = isLiveFlightsEnabled();
  const faresLive = isLiveFaresEnabled();

  const sources: { label: string; value: string; live: boolean }[] = [
    {
      label: 'Flight radar',
      value: flightsLive ? dataSourceSummary.flights : 'Vaanam demo radar · 30 aircraft',
      live: flightsLive,
    },
    {
      label: 'Fare forecast',
      value: faresLive ? dataSourceSummary.fares : 'Vaanam demo dataset · 14-day curve',
      live: faresLive,
    },
    {
      label: 'Airport lookup',
      value:
        appConfig.geocoding.provider === 'local'
          ? 'Local gazetteer · offline'
          : `Geocoding · ${dataSourceSummary.geocoding}`,
      live: appConfig.geocoding.provider !== 'local',
    },
    {
      label: 'Radar map',
      value:
        dataSourceSummary.maps === 'vaanam-vector'
          ? 'Bundled vector map · offline'
          : `Map layer · ${dataSourceSummary.maps}`,
      live: dataSourceSummary.maps !== 'vaanam-vector',
    },
  ];

  const handleReset = () => {
    if (!confirmingReset) {
      setConfirmingReset(true);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setConfirmingReset(false), 3200);
      return;
    }
    resetDemoData();
    setConfirmingReset(false);
    onClose();
    showToast('Demo data restored');
  };

  return (
    <Sheet open={open} onClose={onClose} eyebrow="Vaanam" title="Settings" className="settings-sheet">
      <section className="settings-block" aria-label="Data sources">
        <div className="settings-block__head">
          <span className="section-label">DATA SOURCES</span>
          <span className={`mode-chip ${isLiveMode ? 'is-live' : ''}`}>
            <span className="mode-chip__dot" aria-hidden="true" />
            {isLiveMode ? 'LIVE MODE' : 'DEMO MODE'}
          </span>
        </div>
        <div className="source-list">
          {sources.map((source) => (
            <div key={source.label} className="source-row">
              <span className="source-row__label">{source.label}</span>
              <span className="source-row__value">
                <span className={`source-row__dot ${source.live ? 'is-live' : ''}`} aria-hidden="true" />
                {source.value}
              </span>
            </div>
          ))}
        </div>
        <p className="settings-copy">
          {isLiveMode
            ? 'Live mode is on. If a provider times out or rejects a request, Vaanam quietly falls back to the demo dataset so the app never stalls.'
            : 'Vaanam runs fully offline on its bundled demo dataset. Add provider keys to .env and set VITE_DATA_MODE=live to stream real fares and flight status.'}
        </p>
      </section>

      <section className="settings-block" aria-label="Notifications">
        <span className="section-label">NOTIFICATIONS</span>
        <div className="settings-toggles">
          {NOTIFICATION_COPY.map((item) => (
            <div key={item.key} className="settings-toggle-row">
              <div className="settings-toggle-row__copy">
                <span className="settings-toggle-row__title">{item.title}</span>
                <span className="settings-toggle-row__desc">{item.description}</span>
              </div>
              <Toggle
                checked={state.notifications[item.key]}
                onChange={(value) => setNotification(item.key, value)}
                label={item.title}
              />
            </div>
          ))}
        </div>
      </section>

      <section className="settings-block" aria-label="About and reset">
        <div className="install-tip">
          <span className="install-tip__icon">
            <Icon name="arrow-up-right" size={16} strokeWidth={1.9} />
          </span>
          <div>
            <span className="install-tip__title">Install as an app</span>
            <span className="install-tip__desc">
              On iPhone, open in Safari → Share → <strong>Add to Home Screen</strong> for a full-screen,
              AMOLED-black Vaanam with offline launch.
            </span>
          </div>
        </div>

        <button
          type="button"
          className={`button-ghost button-ghost--full ${confirmingReset ? 'is-confirming' : ''}`}
          onClick={handleReset}
        >
          <Icon name={confirmingReset ? 'check' : 'refresh'} size={15} strokeWidth={2} />
          {confirmingReset ? 'TAP AGAIN TO RESET WATCHLIST, ALERTS & SETTINGS' : 'RESET DEMO DATA'}
        </button>

        <p className="settings-version">Vaanam : Flight Tracker · v1.0.0 · Fares & radar are illustrative in demo mode.</p>
      </section>
    </Sheet>
  );
}
