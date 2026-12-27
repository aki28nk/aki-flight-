import { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { LiveFlight } from '../../services/flights/types';
import { getAirport } from '../../data/airports';
import { interpolateGreatCircle } from '../../utils/geo';
import { effectiveFlightState } from '../../services/flights/liveFlightsService';
import { normalizeBearing } from '../../utils/motion';

function planeIcon(rotation: number, selected: boolean) {
  const color = selected ? '#ffffff' : '#d6d6db';
  const glow = selected ? 'drop-shadow(0 0 8px rgba(255,255,255,0.55))' : 'none';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" style="transform:rotate(${rotation}deg);filter:${glow}"><path fill="${color}" d="M12 2c1 0 1.75 1.65 1.75 3.65v4.05l7.25 4.55v2.1l-7.25-2.3v4.25l2.2 1.7V22L12 21.3 8.05 22v-1.9l2.2-1.7v-4.25L3 16.45v-2.1l7.25-4.55V5.65C10.25 3.65 11 2 12 2Z"/></svg>`;
  return L.divIcon({ html: svg, className: 'va-plane-icon', iconSize: [28, 28], iconAnchor: [14, 14] });
}

function dotIcon() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 12 12"><circle cx="6" cy="6" r="3.5" fill="#fff"/><circle cx="6" cy="6" r="5" fill="none" stroke="#fff" stroke-opacity="0.35"/></svg>`;
  return L.divIcon({ html: svg, className: 'va-dot-icon', iconSize: [12, 12], iconAnchor: [6, 6] });
}

function FitSelected({ flight, nowMs }: { flight: LiveFlight | null; nowMs: number }) {
  const map = useMap();
  useEffect(() => {
    if (!flight) return;
    const o = getAirport(flight.origin);
    const d = getAirport(flight.destination);
    if (!o || !d) return;
    const p = flightPoint(flight, nowMs);
    const bounds = L.latLngBounds([[o.lat, o.lon], [d.lat, d.lon], [p.lat, p.lon]]);
    map.fitBounds(bounds.pad(0.35), { animate: true, duration: 0.8, maxZoom: 6 });
  }, [flight?.id, map, flight]);
  return null;
}

function flightPoint(flight: LiveFlight, nowMs: number): { lat: number; lon: number; bearing: number } {
  if (typeof flight.lat === 'number' && typeof flight.lon === 'number') {
    return { lat: flight.lat, lon: flight.lon, bearing: normalizeBearing(flight.trackDeg ?? 0) };
  }
  const o = getAirport(flight.origin);
  const d = getAirport(flight.destination);
  if (!o || !d) return { lat: 20, lon: 0, bearing: 0 };
  const eff = effectiveFlightState(flight, nowMs);
  const p = interpolateGreatCircle(o, d, eff.progress);
  // bearing approximation
  const p2 = interpolateGreatCircle(o, d, Math.min(0.999, eff.progress + 0.01));
  const bearing = (Math.atan2(p2.lon - p.lon, p2.lat - p.lat) * 180) / Math.PI;
  return { lat: p.lat, lon: p.lon, bearing: normalizeBearing(bearing) };
}

export function LiveLeafletMap({
  flights,
  selectedFlight,
  onSelect,
  nowMs,
}: {
  flights: LiveFlight[];
  selectedFlight: LiveFlight | null;
  onSelect: (id: string) => void;
  nowMs: number;
}) {
  const selected = selectedFlight;
  const selectedRoute = useMemo(() => {
    if (!selected) return null;
    const o = getAirport(selected.origin); const d = getAirport(selected.destination);
    if (!o || !d) return null;
    const pts: [number, number][] = [];
    for (let i = 0; i <= 48; i++) { const p = interpolateGreatCircle(o, d, i / 48); pts.push([p.lat, p.lon]); }
    return { o, d, pts };
  }, [selected]);

  return (
    <MapContainer center={[22, 55]} zoom={3} minZoom={2} maxZoom={10} zoomControl={false} className="leaflet-map" style={{ height: '100%', width: '100%', background: '#05070b' }}>
      <TileLayer
        attribution='&copy; OpenStreetMap contributors &copy; CARTO'
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
      />
      <FitSelected flight={selected} nowMs={nowMs} />

      {selectedRoute && (
        <>
          <Polyline positions={selectedRoute.pts} pathOptions={{ color: '#ffffff', weight: 1.5, opacity: 0.85, dashArray: '6 8' }} />
          <Marker position={[selectedRoute.o.lat, selectedRoute.o.lon]} icon={dotIcon()}>
            <Tooltip permanent direction="right" offset={[8, 0]} className="map-city-label">{selectedRoute.o.iata}</Tooltip>
          </Marker>
          <Marker position={[selectedRoute.d.lat, selectedRoute.d.lon]} icon={dotIcon()}>
            <Tooltip permanent direction="right" offset={[8, 0]} className="map-city-label">{selectedRoute.d.iata}</Tooltip>
          </Marker>
        </>
      )}

      {flights.map((flight) => {
        const p = flightPoint(flight, nowMs);
        const isSelected = selected?.id === flight.id;
        return (
          <Marker key={flight.id} position={[p.lat, p.lon]} icon={planeIcon(p.bearing, isSelected)} eventHandlers={{ click: () => onSelect(flight.id) }}>
            <Tooltip direction="top" offset={[0, -10]} opacity={1} className="map-flight-tip">
              <span className="map-flight-tip__id">{flight.flightNumber}</span>
              <span className="map-flight-tip__route">{flight.origin} → {flight.destination}{flight.routeVerified ? '' : ' · approx'}</span>
            </Tooltip>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
