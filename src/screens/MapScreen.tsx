import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import { LiveLeafletMap } from '../components/map/LiveLeafletMap';
import { Icon } from '../components/Icon';
import { AirlineLogo } from '../components/AirlineLogo';
import { useNow } from '../hooks/useNow';
import { effectiveFlightState } from '../services/flights/liveFlightsService';
import { formatEtaShort } from '../utils/dates';
import { getAirport } from '../data/airports';

export function MapScreen() {
  const { flights, flightMeta, selectedFlight, selectFlight, refreshFlights } = useApp();
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const now = useNow(2000);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return flights;
    return flights.filter((f: any) => [f.flightNumber, f.callsign, f.airlineName, f.origin, f.destination].join(' ').toLowerCase().includes(q));
  }, [flights, query]);

  const shown = filtered.slice(0, 120);
  const selected = selectedFlight && shown.some((f: any) => f.id === selectedFlight.id) ? selectedFlight : (shown[0] ?? null);

  useEffect(() => { if (selected && (!selectedFlight || selectedFlight.id !== selected.id)) selectFlight(selected.id); }, [selected?.id]);

  const onRefresh = async () => {
    setRefreshing(true);
    try { if (refreshFlights) await refreshFlights(true); } finally { setRefreshing(false); }
  };

  const eff = selected ? effectiveFlightState(selected, now) : null;
  const origin = selected ? getAirport(selected.origin) : null;
  const dest = selected ? getAirport(selected.destination) : null;

  return (
    <div className="screen map-screen">
      <div className="map-canvas-wrap">
        <LiveLeafletMap flights={shown} selectedFlight={selected} onSelect={(id) => selectFlight(id)} nowMs={now} />
      </div>

      <div className="map-overlay-top">
        <div className="map-title-row">
          <div>
            <span className="eyebrow"><span className="eyebrow__pulse" aria-hidden="true" />LIVE RADAR</span>
            <h1 className="map-title">Live flight map</h1>
            <p className="map-sub">{flightMeta.provider}{flightMeta.notice ? ` · ${flightMeta.notice}` : ''}</p>
          </div>
          <button type="button" className={`icon-button ${refreshing ? 'is-spin' : ''}`} aria-label="Refresh live flights" onClick={onRefresh}>
            <Icon name="refresh" size={18} />
          </button>
        </div>

        <div className="map-search">
          <Icon name="search" size={16} />
          <input className="map-search__input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search flight, airline, airport…" aria-label="Search live flights" />
          {query && <button type="button" className="map-search__clear" onClick={() => setQuery('')} aria-label="Clear"><Icon name="close" size={14} /></button>}
        </div>
        <div className="map-count">{shown.length} flights shown · tap a plane to track</div>
      </div>

      <div className="map-bottom">
        {selected ? (
          <div className="flight-card">
            <div className="flight-card__top">
              <div className="flight-card__identity">
                <AirlineLogo logo={selected.logo} code={selected.airlineCode} size="md" />
                <div>
                  <div className="flight-card__flight">{selected.flightNumber}</div>
                  <div className="flight-card__airline">{selected.airlineName}</div>
                </div>
              </div>
              <span className={`status-pill status-pill--${selected.status}`}>
                {selected.routeVerified === false ? 'ROUTE APPROX' : selected.status === 'enroute' ? 'EN ROUTE' : selected.status.toUpperCase()}
              </span>
            </div>
            <div className="flight-card__route">
              <div className="flight-card__point">
                <span className="flight-card__code">{selected.origin}</span>
                <span className="flight-card__city">{origin?.city ?? selected.origin}</span>
              </div>
              <div className="flight-card__track">
                <span className="flight-card__track-line" />
                <Icon name="plane" size={14} />
                <span className="flight-card__track-line" />
              </div>
              <div className="flight-card__point flight-card__point--right">
                <span className="flight-card__code">{selected.destination}</span>
                <span className="flight-card__city">{dest?.city ?? selected.destination}</span>
              </div>
            </div>
            <div className="flight-card__stats">
              <div className="flight-card__stat"><span className="flight-card__stat-label">ALTITUDE</span><span className="flight-card__stat-value">{selected.altitudeFt ? `${selected.altitudeFt.toLocaleString()} ft` : '—'}</span></div>
              <div className="flight-card__stat"><span className="flight-card__stat-label">SPEED</span><span className="flight-card__stat-value">{selected.speedKts ? `${selected.speedKts} kts` : '—'}</span></div>
              <div className="flight-card__stat"><span className="flight-card__stat-label">ETA</span><span className="flight-card__stat-value">{eff ? formatEtaShort(eff.etaSeconds) : '—'}</span></div>
            </div>
          </div>
        ) : (
          <div className="flight-card flight-card--empty">
            <Icon name="map" size={20} />
            <span>{flights.length === 0 ? 'Waiting for live flight data…' : 'Tap a plane to see flight details.'}</span>
          </div>
        )}
      </div>
    </div>
  );
}
