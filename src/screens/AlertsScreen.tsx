import { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from '../state/AppContext';
import type { PriceAlert, WatchedRoute } from '../data/mockAlerts';
import { useNow } from '../hooks/useNow';
import { getAirport } from '../data/airports';
import { formatRemainingCountdown, relativeTimeFromNow } from '../utils/dates';
import { clamp, hashString } from '../utils/format';
import { AirlineLogo } from '../components/AirlineLogo';
import { Icon } from '../components/Icon';
import { RouteLine } from '../components/RouteLine';
import { effectiveFlightState } from '../services/flights/liveFlightsService';

function sparkHeights(id: string): number[] {
  const hash = hashString(id);
  return Array.from({ length: 7 }, (_, index) => 2 + ((hash >> (index * 3)) % 5) + (index > 4 ? 0 : 1));
}

export function AlertsScreen() {
  const { state, flights, setTab, searchRoute, openFlightOnMap, markAlertRead, markAllAlertsRead, dismissAlert, toggleWatchStatus, showToast } = useApp();
  const now = useNow(1000);

  const activityFlight = useMemo(() => flights.find((f) => f.id === state.selectedFlightId) ?? flights[0] ?? null, [flights, state.selectedFlightId]);
  const activityOrigin = activityFlight ? getAirport(activityFlight.origin) : undefined;
  const activityDestination = activityFlight ? getAirport(activityFlight.destination) : undefined;
  const eff = activityFlight ? effectiveFlightState(activityFlight, now) : null;
  const remainingSec = eff?.etaSeconds ?? 0;
  const activityProgress = clamp(eff?.progress ?? 0, 0, 1);
  const activityPct = Math.round(activityProgress * 100);
  const countdownLabel = !activityFlight ? 'NO LIVE FLIGHT' : remainingSec <= 0 ? 'ARRIVED' : formatRemainingCountdown(remainingSec);

  const alerts = state.alerts;
  const unreadCount = alerts.filter((alert) => alert.unread).length;
  const watched = state.watched;
  const currentTime = useMemo(() => new Date(now), [now]);

  const handleAlertOpen = (alert: PriceAlert) => {
    markAlertRead(alert.id);
    if (alert.kind === 'delay' && alert.flightNumber) openFlightOnMap(alert.flightNumber.replace(/\s+/g, '').toUpperCase());
    else searchRoute(alert.origin, alert.destination);
  };

  const handleToggleWatch = (item: WatchedRoute) => {
    toggleWatchStatus(item.id);
    showToast(item.status === 'watching' ? `Price alert set for ${item.origin} → ${item.destination}` : `Now watching ${item.origin} → ${item.destination}`);
  };

  return (
    <div className="screen alerts-screen">
      <header className="topbar alerts-topbar">
        <div className="alerts-heading">
          <span className="eyebrow">YOUR FLIGHTS</span>
          <h1 className="alerts-title">ALERTS &amp; LIVE STATUS</h1>
        </div>
        <span className={`alerts-bell ${unreadCount > 0 ? 'has-unread' : ''}`} aria-label={`${unreadCount} unread alerts`}>
          <Icon name="bell-ring" size={18} strokeWidth={1.8} />
          {unreadCount > 0 && <i aria-hidden="true">{unreadCount}</i>}
        </span>
      </header>

      <div className="screen__scroll alerts-scroll">
        <motion.section className="live-activity" aria-label="Live activity" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 34 }}>
          <div className="live-activity__glow" aria-hidden="true" />
          <header className="live-activity__head">
            <span className="live-activity__label"><span className="live-activity__dot" aria-hidden="true" />LIVE ACTIVITY</span>
            <span className="live-activity__remaining">{countdownLabel}</span>
          </header>

          {activityFlight ? (
            <>
              <div className="live-activity__flight">
                <AirlineLogo logo={activityFlight.logo} code={activityFlight.airlineCode} size="sm" />
                <span className="live-activity__flight-number">{activityFlight.flightNumber}</span>
                <span className="live-activity__bar" aria-hidden="true">|</span>
                <span className="live-activity__airline">{activityFlight.airlineName.toUpperCase()}</span>
              </div>

              <RouteLine size="lg" origin={activityFlight.origin} destination={activityFlight.destination} originCity={activityOrigin?.city} destinationCity={activityDestination?.city} progress={activityProgress} className="live-activity__route" />

              <div className="live-activity__progress">
                <div className="progress-track progress-track--glow" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={activityPct}>
                  <motion.span className="progress-track__fill" animate={{ width: `${activityPct}%` }} transition={{ type: 'spring', stiffness: 110, damping: 24 }} />
                </div>
                <span className="live-activity__pct">{activityPct}%</span>
              </div>

              <footer className="live-activity__foot">
                <span className="live-activity__terminal">{activityFlight.altitudeFt ? `${activityFlight.altitudeFt.toLocaleString()} ft` : '—'} <span aria-hidden="true">•</span> {activityFlight.speedKts ? `${activityFlight.speedKts} kts` : '—'}</span>
                <button type="button" className="live-activity__track" onClick={() => openFlightOnMap(activityFlight.id)}>TRACK ON LIVE MAP <Icon name="arrow-right" size={13} strokeWidth={2.2} /></button>
              </footer>
            </>
          ) : (
            <div className="empty-state empty-state--compact"><span className="empty-state__title">No live flight selected</span><span className="empty-state__desc">Open Live Map and tap a plane to track it here.</span><button type="button" className="button-secondary" onClick={() => setTab('map')}>OPEN LIVE MAP</button></div>
          )}
        </motion.section>

        <section className="alerts-section" aria-label="Alerts">
          <div className="section-head">
            <span className="section-label">ALERTS</span>
            <div className="section-head__right">
              {unreadCount > 0 && <span className="count-pill">{unreadCount} NEW</span>}
              {unreadCount > 0 && <button type="button" className="text-button" onClick={markAllAlertsRead}>Mark all read</button>}
            </div>
          </div>

          {alerts.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state__icon" aria-hidden="true"><Icon name="bell" size={22} strokeWidth={1.7} /></span>
              <span className="empty-state__title">No alerts yet</span>
              <span className="empty-state__desc">Watch a route from the Prices tab to get price alerts here.</span>
              <div className="empty-state__actions"><button type="button" className="button-secondary" onClick={() => setTab('search')}>SEARCH FLIGHTS</button></div>
            </div>
          ) : (
            <div className="alert-list">
              <AnimatePresence initial={false}>
                {alerts.map((alert) => {
                  const isDelay = alert.kind === 'delay';
                  const timeLabel = relativeTimeFromNow(alert.createdAt, currentTime);
                  return (
                    <motion.article key={alert.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -20, transition: { duration: 0.18 } }} className={`alert-card ${alert.unread ? 'is-unread' : ''} ${isDelay ? 'is-delay' : ''}`}>
                      <button type="button" className="alert-card__main" onClick={() => handleAlertOpen(alert)}>
                        <span className="alert-card__icon" aria-hidden="true"><Icon name={isDelay ? 'clock' : 'trend-down'} size={19} strokeWidth={1.9} /></span>
                        <span className="alert-card__body">
                          <span className="alert-card__top">
                            <span className="alert-card__route">{alert.origin}<span className="alert-card__arrow" aria-hidden="true">→</span>{alert.destination}</span>
                            {alert.unread && <span className="alert-card__new">NEW</span>}
                            <span className="alert-card__time">{timeLabel}</span>
                          </span>
                          <span className="alert-card__headline">{alert.headline}</span>
                          <span className="alert-card__detail">{alert.detail}</span>
                          <span className="alert-card__cta">{isDelay ? 'Track on live map' : 'View fares & forecast'} <Icon name="arrow-right" size={12} strokeWidth={2.1} /></span>
                        </span>
                      </button>
                      <button type="button" className="alert-card__dismiss" aria-label="Dismiss alert" onClick={() => dismissAlert(alert.id)}><Icon name="close" size={14} strokeWidth={2} /></button>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </section>

        <section className="alerts-section" aria-label="Watched flights">
          <div className="section-head">
            <span className="section-label">WATCHED ROUTES</span>
            <span className="section-hint">Tap to view prices</span>
          </div>

          {watched.length === 0 ? (
            <div className="empty-state empty-state--compact"><span className="empty-state__title">No watched routes yet</span><span className="empty-state__desc">Watch a route from the Prices tab to track it here.</span></div>
          ) : (
            <div className="watched-list">
              {watched.map((item) => {
                const watching = item.status === 'watching';
                const spark = sparkHeights(item.id);
                return (
                  <article key={item.id} className="watched-card">
                    <button type="button" className="watched-card__main" onClick={() => searchRoute(item.origin, item.destination, { cabin: item.cabin, passengers: item.passengers })}>
                      <span className="watched-card__top">
                        <span className="watched-card__route">{item.origin}<span className="watched-card__arrow" aria-hidden="true">→</span>{item.destination}</span>
                        <span className="watched-card__spark" aria-hidden="true">{spark.map((height, column) => <span key={column} className="watched-card__spark-col">{Array.from({ length: height }, (_, dot) => <i key={dot} />)}</span>)}</span>
                      </span>
                      <span className="watched-card__price">₹{item.fareINR.toLocaleString('en-IN')}</span>
                      <span className="watched-card__meta">{item.note}</span>
                    </button>
                    <button type="button" className={`watch-toggle ${watching ? 'is-watching' : 'is-alert'}`} onClick={() => handleToggleWatch(item)}>
                      <Icon name={watching ? 'eye' : 'bell'} size={13} strokeWidth={2} />
                      <span>{watching ? 'WATCHING' : 'ALERT SET'}</span>
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
