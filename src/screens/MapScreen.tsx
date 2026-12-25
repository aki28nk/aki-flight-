import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from '../state/AppContext';
import type { MapLayerId } from '../state/types';
import type { LiveFlight } from '../services/flights/types';
import { effectiveFlightState } from '../services/flights/liveFlightsService';
import { featuredFlights, searchFlights } from '../services/flights/searchFlights';
import { getAirport } from '../data/airports';
import { RADAR_CITIES } from '../data/mockFlights';
import { buildGreatCircle, interpolateGreatCircle, screenBearing } from '../utils/geo';
import { formatEtaShort } from '../utils/dates';
import { clamp } from '../utils/format';
import {
  MAX_ZOOM,
  WORLD_HALF,
  WORLD_SIZE,
  basePoint,
  fitCameraToRoute,
  minZoomForWidth,
  nearestWorldCopy,
  normalizeCenter,
  panCamera,
  projectBase,
  projectLonLat,
  routeBasePoint,
  scaleFromZoom,
  zoomCameraAt,
  type Camera,
  type MapSize,
  type Point,
} from '../utils/radarMath';
import { RadarWorld } from '../components/radar/RadarWorld';
import { AirlineLogo } from '../components/AirlineLogo';
import { Icon } from '../components/Icon';
import { RouteLine } from '../components/RouteLine';
import { useNow } from '../hooks/useNow';

const PLANE_PATH =
  'M12 2c1 0 1.75 1.65 1.75 3.65v4.05l7.25 4.55v2.1l-7.25-2.3v4.25l2.2 1.7V22L12 21.3 8.05 22v-1.9l2.2-1.7v-4.25L3 16.45v-2.1l7.25-4.55V5.65C10.25 3.65 11 2 12 2Z';

const LAYERS: { id: MapLayerId; label: string; hint: string }[] = [
  { id: 'standard', label: 'Standard', hint: 'Borders, grid & labels' },
  { id: 'minimal', label: 'Minimal', hint: 'Coastlines only' },
  { id: 'terrain', label: 'Terrain', hint: 'Dotted landmass' },
];

const POPOVER_TWEEN = { type: 'spring' as const, stiffness: 520, damping: 36, mass: 0.7 };

function flightStatusLabel(flight: LiveFlight): string {
  switch (flight.status) {
    case 'delayed':
      return `DELAYED${flight.delayMin ? ` ${flight.delayMin}M` : ''}`;
    case 'landed':
      return 'LANDED';
    case 'scheduled':
      return 'SCHEDULED';
    default:
      return 'EN ROUTE';
  }
}

interface PlaneRender {
  flight: LiveFlight;
  x: number;
  y: number;
  bearing: number;
}

interface SelectedRouteRender {
  path: string;
  origin: Point;
  destination: Point;
  originCode: string;
  destinationCode: string;
  plane: { x: number; y: number; bearing: number };
}

export function MapScreen() {
  const { state, flights, flightMeta, selectedFlight, selectFlight, setMapLayer, showToast } = useApp();
  const now = useNow(1000);
  const layer = state.mapLayer;

  const rootRef = useRef<HTMLDivElement>(null);
  const topCoreRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const worldGroupRef = useRef<SVGGElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [size, setSize] = useState<MapSize>({ width: 0, height: 0 });
  const [camera, setCameraState] = useState<Camera | null>(null);
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [layerOpen, setLayerOpen] = useState(false);
  const [dragging, setDragging] = useState(false);

  const cameraRef = useRef<Camera | null>(null);
  const sizeRef = useRef<MapSize>({ width: 0, height: 0 });
  const insetsRef = useRef({ top: 122, bottom: 250 });
  const selectedRef = useRef(selectedFlight);
  selectedRef.current = selectedFlight;

  const rafRef = useRef<number | null>(null);
  const blurTimerRef = useRef<number | null>(null);
  const panResetTimerRef = useRef<number | null>(null);
  const didPanRef = useRef(false);

  // Pointer bookkeeping for pan + pinch.
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const panRef = useRef<{ pointerId: number; startX: number; startY: number; startCenter: Point } | null>(null);
  const pinchRef = useRef<{
    startDist: number;
    startZoom: number;
    startCenter: Point;
    startMid: Point;
  } | null>(null);

  /* ───────────────────────── Camera plumbing ───────────────────────── */

  const applyCamera = useCallback((next: Camera, width: number) => {
    cameraRef.current = next;
    const scale = scaleFromZoom(next.zoom);
    const tx = width / 2 - scale * next.center.x;
    const ty = next.anchorY - scale * next.center.y;
    worldGroupRef.current?.setAttribute(
      'transform',
      `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${scale.toFixed(5)})`,
    );
    setCameraState(next);
  }, []);

  const animateTo = useCallback(
    (target: Camera, duration = 560) => {
      const width = sizeRef.current.width;
      if (!width) return;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      const start = cameraRef.current;
      if (!start) {
        applyCamera(target, width);
        return;
      }

      const reduceMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduceMotion || duration <= 0) {
        applyCamera(target, width);
        return;
      }

      // Interpolate the shortest way around the world for longitude.
      let dx = target.center.x - start.center.x;
      if (dx > WORLD_HALF) dx -= WORLD_SIZE;
      if (dx < -WORLD_HALF) dx += WORLD_SIZE;
      const dy = target.center.y - start.center.y;
      const dz = target.zoom - start.zoom;
      const dAnchor = target.anchorY - start.anchorY;
      const t0 = performance.now();

      const step = (time: number) => {
        const t = Math.min(1, (time - t0) / duration);
        const eased = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
        const next: Camera = {
          center: normalizeCenter({
            x: start.center.x + dx * eased,
            y: start.center.y + dy * eased,
          }),
          zoom: start.zoom + dz * eased,
          anchorY: start.anchorY + dAnchor * eased,
        };
        applyCamera(next, sizeRef.current.width);
        if (t < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          rafRef.current = null;
          applyCamera(target, sizeRef.current.width);
        }
      };
      rafRef.current = requestAnimationFrame(step);
    },
    [applyCamera],
  );

  const measureInsets = useCallback((height: number) => {
    const root = rootRef.current;
    const fallback = { top: 122, bottom: Math.min(268, height * 0.36) };
    if (!root) return fallback;
    const rootTop = root.getBoundingClientRect().top;
    const coreRect = topCoreRef.current?.getBoundingClientRect();
    const cardRect = cardRef.current?.getBoundingClientRect();
    const top = coreRect ? coreRect.bottom - rootTop + 14 : fallback.top;
    const bottom = cardRect ? height - (cardRect.top - rootTop) + 14 : fallback.bottom;
    const safe = {
      top: clamp(top, 84, height * 0.42),
      bottom: clamp(bottom, 120, Math.max(160, height * 0.56)),
    };
    insetsRef.current = safe;
    return safe;
  }, []);

  const fitFlight = useCallback(
    (flight: LiveFlight, animate: boolean) => {
      const { width, height } = sizeRef.current;
      if (!width || !height) return;
      const origin = getAirport(flight.origin);
      const destination = getAirport(flight.destination);
      if (!origin || !destination) return;
      const insets = measureInsets(height);
      const target = fitCameraToRoute(origin, destination, { width, height }, insets);
      if (animate) {
        animateTo(target, 620);
      } else {
        if (rafRef.current) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        applyCamera(target, width);
      }
    },
    [animateTo, applyCamera, measureInsets],
  );

  // Track the viewport size.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const updateSize = () => {
      const rect = root.getBoundingClientRect();
      const width = Math.round(rect.width);
      const height = Math.round(rect.height);
      if (width <= 0 || height <= 0) return;
      const prev = sizeRef.current;
      if (prev.width === width && prev.height === height) return;
      sizeRef.current = { width, height };
      setSize({ width, height });
    };

    updateSize();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateSize);
      observer.observe(root);
    }
    window.addEventListener('orientationchange', updateSize);
    return () => {
      observer?.disconnect();
      window.removeEventListener('orientationchange', updateSize);
    };
  }, []);

  // Fit the selected route whenever the viewport (re)measures.
  useEffect(() => {
    if (!size.width || !size.height) return;
    const frame = requestAnimationFrame(() => {
      measureInsets(size.height);
      fitFlight(selectedRef.current, false);
    });
    return () => cancelAnimationFrame(frame);
  }, [size.width, size.height, fitFlight, measureInsets]);

  // Wheel zoom (non-passive so we can prevent page zoom/scroll over the map).
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onWheel = (event: WheelEvent) => {
      const target = event.target as Element | null;
      if (target?.closest('.map-search, .map-controls-dock, .flight-card, .map-top')) return;
      const cam = cameraRef.current;
      const { width } = sizeRef.current;
      if (!cam || !width) return;
      event.preventDefault();
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      const rect = root.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      const delta = clamp(-event.deltaY * 0.0022, -0.5, 0.5);
      applyCamera(zoomCameraAt(cam, delta, width, px, py), width);
    };
    root.addEventListener('wheel', onWheel, { passive: false });
    return () => root.removeEventListener('wheel', onWheel);
  }, [applyCamera]);

  // Clean up timers/animations on unmount.
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
      if (panResetTimerRef.current) window.clearTimeout(panResetTimerRef.current);
    };
  }, []);

  /* ───────────────────────── Map gestures ───────────────────────── */

  const handleViewportPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const cam = cameraRef.current;
    if (!cam) return;

    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    // Tapping the map dismisses the search dropdown / layer popover.
    (document.activeElement as HTMLElement | null)?.blur?.();
    setLayerOpen(false);

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture can fail for synthetic events; panning still works.
    }

    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointersRef.current.size === 1) {
      didPanRef.current = false;
      panRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startCenter: { ...cam.center },
      };
      pinchRef.current = null;
      setDragging(true);
    } else if (pointersRef.current.size === 2) {
      const points = [...pointersRef.current.values()];
      const dist = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      const rootRect = rootRef.current?.getBoundingClientRect();
      if (!rootRect) return;
      const mid = {
        x: (points[0].x + points[1].x) / 2 - rootRect.left,
        y: (points[0].y + points[1].y) / 2 - rootRect.top,
      };
      pinchRef.current = {
        startDist: Math.max(dist, 12),
        startZoom: cam.zoom,
        startCenter: { ...cam.center },
        startMid: mid,
      };
      panRef.current = null;
    }
  };

  const handleViewportPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const cam = cameraRef.current;
    const { width } = sizeRef.current;
    if (!cam || !width) return;

    if (pointersRef.current.size >= 2 && pinchRef.current) {
      const points = [...pointersRef.current.values()];
      const dist = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      const pinch = pinchRef.current;
      const rootRect = rootRef.current?.getBoundingClientRect();
      if (!rootRect) return;
      const mid = {
        x: (points[0].x + points[1].x) / 2 - rootRect.left,
        y: (points[0].y + points[1].y) / 2 - rootRect.top,
      };
      const nextZoom = clamp(
        pinch.startZoom + Math.log2(Math.max(dist, 6) / pinch.startDist),
        minZoomForWidth(width) + 0.02,
        MAX_ZOOM,
      );
      const startScale = scaleFromZoom(pinch.startZoom);
      const nextScale = scaleFromZoom(nextZoom);
      const baseAtStartMid = {
        x: pinch.startCenter.x + (pinch.startMid.x - width / 2) / startScale,
        y: pinch.startCenter.y + (pinch.startMid.y - cam.anchorY) / startScale,
      };
      const nextCenter = normalizeCenter({
        x: baseAtStartMid.x - (mid.x - width / 2) / nextScale,
        y: baseAtStartMid.y - (mid.y - cam.anchorY) / nextScale,
      });
      didPanRef.current = true;
      applyCamera({ ...cam, center: nextCenter, zoom: nextZoom }, width);
      return;
    }

    const pan = panRef.current;
    if (!pan || pan.pointerId !== event.pointerId) return;
    const dx = event.clientX - pan.startX;
    const dy = event.clientY - pan.startY;
    if (Math.abs(dx) + Math.abs(dy) > 4) didPanRef.current = true;
    applyCamera(panCamera(cam, dx, dy, pan.startCenter), width);
  };

  const handleViewportPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(event.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;

    if (panRef.current?.pointerId === event.pointerId) {
      panRef.current = null;
    }

    if (pointersRef.current.size === 1) {
      // One finger lifted after a pinch: resume panning with the remaining finger.
      const [pointerId, point] = [...pointersRef.current.entries()][0];
      const cam = cameraRef.current;
      if (cam) {
        panRef.current = { pointerId, startX: point.x, startY: point.y, startCenter: { ...cam.center } };
      }
    }

    if (pointersRef.current.size === 0) {
      setDragging(false);
      if (panResetTimerRef.current) window.clearTimeout(panResetTimerRef.current);
      panResetTimerRef.current = window.setTimeout(() => {
        didPanRef.current = false;
      }, 90);
    }
  };

  const handleZoomButton = (delta: number) => {
    const cam = cameraRef.current;
    const { width } = sizeRef.current;
    if (!cam || !width) return;
    setLayerOpen(false);
    animateTo(zoomCameraAt(cam, delta, width), 300);
  };

  /* ───────────────────────── Search + selection ───────────────────────── */

  const featured = useMemo(() => featuredFlights(flights), [flights]);
  const trimmedQuery = query.trim();
  const results = useMemo(
    () => (trimmedQuery ? searchFlights(flights, trimmedQuery, 6) : featured),
    [trimmedQuery, flights, featured],
  );

  const blurSearch = useCallback(() => {
    if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
    setSearchFocused(false);
    inputRef.current?.blur();
  }, []);

  const handlePickFlight = (flight: LiveFlight) => {
    selectFlight(flight.id);
    setQuery('');
    setLayerOpen(false);
    blurSearch();
    // Fit on the next frame, once the dropdown is no longer covering the map.
    requestAnimationFrame(() => fitFlight(flight, true));
  };

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const first = results[0];
      if (first) {
        handlePickFlight(first);
      } else if (trimmedQuery) {
        showToast(`No flights match “${trimmedQuery}”`);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setQuery('');
      blurSearch();
    }
  };

  const handlePlaneSelect = (event: ReactMouseEvent<SVGGElement>, flight: LiveFlight) => {
    event.stopPropagation();
    if (didPanRef.current) return;
    selectFlight(flight.id);
    setLayerOpen(false);
  };

  /* ───────────────────────── Derived render data ───────────────────────── */

  const labels = useMemo(() => {
    if (!camera || !size.width) return [];
    const showMinor = camera.zoom >= 2.55;
    return RADAR_CITIES.filter((city) => city.major || showMinor)
      .map((city) => {
        const point = projectLonLat(city.lon, city.lat, camera, size.width);
        // Flip labels near the right edge so cities like Chennai stay fully on screen.
        const labelWidth = city.name.length * 7.2 + 12;
        const flip = point.x + 6 + labelWidth > size.width - 6 && point.x - 6 - labelWidth > 6;
        return { ...city, x: point.x, y: point.y, flip };
      })
      .filter((city) => city.x > 16 && city.x < size.width - 16 && city.y > 8 && city.y < size.height - 8);
  }, [camera, size.width, size.height]);

  const planes = useMemo<PlaneRender[]>(() => {
    if (!camera || !size.width) return [];
    const list: PlaneRender[] = [];
    for (const flight of flights) {
      if (flight.id === selectedFlight.id) continue;
      const origin = getAirport(flight.origin);
      const destination = getAirport(flight.destination);
      if (!origin || !destination) continue;
      const state = effectiveFlightState(flight, now);
      const position = interpolateGreatCircle(origin, destination, clamp(state.progress, 0, 0.999));
      const ahead = interpolateGreatCircle(origin, destination, clamp(state.progress + 0.012, 0, 1));
      const base = nearestWorldCopy(basePoint(position.lon, position.lat), camera.center);
      const aheadBase = nearestWorldCopy(basePoint(ahead.lon, ahead.lat), camera.center);
      const point = projectBase(base, camera, size.width);
      const aheadPoint = projectBase(aheadBase, camera, size.width);
      if (point.x < -36 || point.x > size.width + 36 || point.y < -36 || point.y > size.height + 36) continue;
      list.push({ flight, x: point.x, y: point.y, bearing: screenBearing(point, aheadPoint) });
    }
    return list;
  }, [camera, flights, now, selectedFlight.id, size.width, size.height]);

  const selectedRoute = useMemo<SelectedRouteRender | null>(() => {
    if (!camera || !size.width) return null;
    const origin = getAirport(selectedFlight.origin);
    const destination = getAirport(selectedFlight.destination);
    if (!origin || !destination) return null;
    const refBase = nearestWorldCopy(basePoint(origin.lon, origin.lat), camera.center);
    const refX = refBase.x;
    const greatCircle = buildGreatCircle(origin, destination, 96);
    const points = greatCircle.map(([lon, lat]) => projectBase(routeBasePoint(lon, lat, refX), camera, size.width));
    const state = effectiveFlightState(selectedFlight, now);
    const progress = clamp(state.progress, 0, 0.9995);
    const position = interpolateGreatCircle(origin, destination, progress);
    const ahead = interpolateGreatCircle(origin, destination, Math.min(1, progress + 0.008));
    const planePoint = projectBase(routeBasePoint(position.lon, position.lat, refX), camera, size.width);
    const aheadPoint = projectBase(routeBasePoint(ahead.lon, ahead.lat, refX), camera, size.width);
    const path = `M ${points.map((point) => `${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' L ')}`;
    const first = points[0];
    const last = points[points.length - 1];
    return {
      path,
      origin: first,
      destination: last,
      originCode: origin.iata,
      destinationCode: destination.iata,
      plane: {
        x: planePoint.x,
        y: planePoint.y,
        bearing: screenBearing(planePoint, aheadPoint),
      },
    };
  }, [camera, now, selectedFlight, size.width, size.height]);

  const selectedState = effectiveFlightState(selectedFlight, now);
  const selectedOrigin = getAirport(selectedFlight.origin);
  const selectedDestination = getAirport(selectedFlight.destination);
  const progressPct = Math.round(clamp(selectedState.progress, 0, 1) * 100);
  const etaText = selectedState.arrived ? 'ARRIVED' : formatEtaShort(selectedState.etaSeconds);
  const telemetryItems = [
    selectedFlight.aircraft,
    `ALT: ${selectedFlight.altitudeFt.toLocaleString('en-US')} FT`,
    `SPEED: ${Math.round(selectedFlight.speedKts)} KTS`,
    `ETA: ${etaText}`,
  ];
  const telemetry = telemetryItems.join(' • ');
  const selectedStatus = flightStatusLabel(selectedFlight);
  const liveCount = flights.length;
  const liveTitle = flightMeta.source === 'live' ? `Live via ${flightMeta.provider}` : 'Vaanam demo radar · simulated in real time';
  const zoomInDisabled = Boolean(camera && camera.zoom >= MAX_ZOOM - 0.01);
  const zoomOutDisabled = Boolean(camera && camera.zoom <= minZoomForWidth(Math.max(size.width, 200)) + 0.04);

  return (
    <div className="screen map-screen" ref={rootRef} role="region" aria-label="Live radar map">
      {/* Interactive map canvas */}
      <div
        className={`radar-viewport ${dragging ? 'is-dragging' : ''}`}
        onPointerDown={handleViewportPointerDown}
        onPointerMove={handleViewportPointerMove}
        onPointerUp={handleViewportPointerEnd}
        onPointerCancel={handleViewportPointerEnd}
      >
        <div className="radar-ocean" aria-hidden="true" />
        {size.width > 0 && (
          <div className={`radar-world-wrap ${camera ? 'is-ready' : ''}`}>
            <RadarWorld ref={worldGroupRef} layer={layer} />
          </div>
        )}

        {camera && size.width > 0 && (
          <svg
            className="radar-overlay"
            viewBox={`0 0 ${size.width} ${size.height}`}
            width={size.width}
            height={size.height}
            aria-hidden="true"
            focusable="false"
          >
            {/* city labels */}
            <g className="radar-cities">
              {labels.map((city) => (
                <g key={city.name} transform={`translate(${city.x.toFixed(1)} ${city.y.toFixed(1)})`} className={city.major ? 'is-major' : ''}>
                  <circle r={city.major ? 2.2 : 1.6} />
                  <text x={city.flip ? -6 : 6} y="3.4" textAnchor={city.flip ? 'end' : undefined}>
                    {city.name.toUpperCase()}
                  </text>
                </g>
              ))}
            </g>

            {/* selected route: dashed white great-circle arc */}
            {selectedRoute && (
              <g className="radar-route">
                <path className="radar-route__glow" d={selectedRoute.path} />
                <path className="radar-route__line" d={selectedRoute.path} />
                {[
                  { point: selectedRoute.origin, code: selectedRoute.originCode, key: 'origin' },
                  { point: selectedRoute.destination, code: selectedRoute.destinationCode, key: 'destination' },
                ].map(({ point, code, key }) => (
                  <g key={key} transform={`translate(${point.x.toFixed(1)} ${point.y.toFixed(1)})`}>
                    <circle r="8" className="radar-route__ring" />
                    <circle r="2.8" className="radar-route__dot" />
                    <g transform="translate(0 -15)" className="radar-route__tag">
                      <rect x="-19" y="-10" width="38" height="17" rx="8.5" />
                      <text x="0" y="2.2" textAnchor="middle">
                        {code}
                      </text>
                    </g>
                  </g>
                ))}
              </g>
            )}

            {/* other live aircraft */}
            {planes.map(({ flight, x, y, bearing }) => (
              <g
                key={flight.id}
                className="radar-plane"
                transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => handlePlaneSelect(event, flight)}
              >
                <title>{`${flight.flightNumber} · ${flight.airlineName} · ${flight.origin} → ${flight.destination}`}</title>
                <circle r="17" className="radar-plane__hit" />
                <g transform={`rotate(${bearing.toFixed(1)})`}>
                  <path d={PLANE_PATH} transform="translate(-12 -12) scale(0.74)" className="radar-plane__icon" />
                </g>
              </g>
            ))}

            {/* selected aircraft with pulse */}
            {selectedRoute && (
              <g
                className="radar-selected-plane"
                transform={`translate(${selectedRoute.plane.x.toFixed(1)} ${selectedRoute.plane.y.toFixed(1)})`}
              >
                <circle r="22" className="radar-pulse radar-pulse--one" />
                <circle r="22" className="radar-pulse radar-pulse--two" />
                <circle r="14" className="radar-selected-plane__halo" />
                <g transform={`rotate(${selectedRoute.plane.bearing.toFixed(1)})`}>
                  <path d={PLANE_PATH} transform="translate(-12 -12) scale(1.1)" className="radar-selected-plane__icon" />
                </g>
              </g>
            )}
          </svg>
        )}
      </div>

      {/* Vignette to focus the visible strip */}
      <div className="radar-vignette" aria-hidden="true" />

      {/* Header + search */}
      <div className="map-top">
        <div className="map-top__core" ref={topCoreRef}>
          <header className="map-header">
            <div className="map-header__titles">
              <span className="eyebrow eyebrow--map">
                <span className="eyebrow__pulse" aria-hidden="true" />
                GLOBAL AIRSPACE
              </span>
              <h1 className="map-title">LIVE RADAR MAP</h1>
            </div>
            <span className="live-pill" title={liveTitle}>
              <span className="live-pill__dot" aria-hidden="true" />
              LIVE · {liveCount}
            </span>
          </header>

          <div className={`map-search ${searchFocused ? 'is-focused' : ''}`} role="search">
            <span className="map-search__icon" aria-hidden="true">
              <Icon name="search" size={17} strokeWidth={1.9} />
            </span>
            <input
              ref={inputRef}
              className="map-search__input"
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="Search flight, airline, airport..."
              aria-label="Search flight, airline or airport"
              role="combobox"
              aria-expanded={searchFocused}
              aria-controls="map-search-results"
              aria-autocomplete="list"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setLayerOpen(false);
                if (!searchFocused) setSearchFocused(true);
              }}
              onFocus={() => {
                if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
                setSearchFocused(true);
                setLayerOpen(false);
              }}
              onBlur={() => {
                if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
                blurTimerRef.current = window.setTimeout(() => setSearchFocused(false), 140);
              }}
              onKeyDown={handleSearchKeyDown}
            />
            {query.length > 0 && (
              <button
                type="button"
                className="map-search__clear"
                aria-label="Clear search"
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
              >
                <Icon name="close" size={13} strokeWidth={2.2} />
              </button>
            )}

            <AnimatePresence>
              {searchFocused && (
                <motion.div
                  className="map-search__dropdown"
                  id="map-search-results"
                  role="listbox"
                  aria-label="Flight results"
                  initial={{ opacity: 0, y: -6, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -5, scale: 0.99 }}
                  transition={{ duration: 0.18, ease: [0.32, 0.72, 0, 1] }}
                >
                  <div className="map-search__dropdown-head">
                    <span className="section-label">
                      {trimmedQuery ? `RESULTS · ${results.length}` : 'ON THE RADAR'}
                    </span>
                    <span className="map-search__dropdown-hint">
                      {trimmedQuery ? 'Tap to track' : 'Notable live flights'}
                    </span>
                  </div>

                  {results.length > 0 ? (
                    <div className="map-search__list">
                      {results.map((flight) => {
                        const isSelected = flight.id === selectedFlight.id;
                        const origin = getAirport(flight.origin);
                        const destination = getAirport(flight.destination);
                        const delayed = flight.status === 'delayed';
                        return (
                          <button
                            key={flight.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            className={`map-result ${isSelected ? 'is-selected' : ''}`}
                            onPointerDown={(event) => event.preventDefault()}
                            onClick={() => handlePickFlight(flight)}
                          >
                            <AirlineLogo logo={flight.logo} code={flight.airlineCode} size="sm" />
                            <span className="map-result__copy">
                              <span className="map-result__line">
                                <span className="map-result__number">{flight.flightNumber}</span>
                                <span className="map-result__airline">{flight.airlineName}</span>
                              </span>
                              <span className="map-result__sub">
                                {flight.origin} {origin?.city ? origin.city : ''} → {flight.destination}{' '}
                                {destination?.city ? destination.city : ''}
                              </span>
                            </span>
                            <span className="map-result__side">
                              <span className={`map-result__status ${delayed ? 'is-delayed' : ''}`}>
                                {delayed ? 'DELAYED' : flight.status === 'enroute' ? 'EN ROUTE' : flight.status.toUpperCase()}
                              </span>
                              <span className="map-result__trail" aria-hidden="true">
                                <Icon name={isSelected ? 'check' : 'chevron-right'} size={14} strokeWidth={2} />
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="map-search__empty">
                      <Icon name="search" size={16} />
                      <span>
                        No flights match “{trimmedQuery}”. Try “AI 129”, “Emirates” or “Dubai”.
                      </span>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Right-edge controls: zoom + layer toggle */}
        <div className="map-controls-dock">
          <AnimatePresence>
            {layerOpen && (
              <motion.div
                className="layer-popover"
                role="radiogroup"
                aria-label="Map style"
                initial={{ opacity: 0, x: 8, scale: 0.94 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 8, scale: 0.96 }}
                transition={POPOVER_TWEEN}
                style={{ transformOrigin: 'bottom right' }}
              >
                <span className="layer-popover__label">MAP STYLE</span>
                {LAYERS.map((item) => {
                  const active = layer === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`layer-option ${active ? 'is-active' : ''}`}
                      onClick={() => {
                        setMapLayer(item.id);
                        setLayerOpen(false);
                      }}
                    >
                      <span className={`layer-swatch layer-swatch--${item.id}`} aria-hidden="true" />
                      <span className="layer-option__copy">
                        <span className="layer-option__title">{item.label}</span>
                        <span className="layer-option__hint">{item.hint}</span>
                      </span>
                      <span className={`radio radio--sm ${active ? 'is-checked' : ''}`} aria-hidden="true">
                        {active && <Icon name="check" size={10} strokeWidth={3} />}
                      </span>
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="map-controls" role="group" aria-label="Map controls">
            <button
              type="button"
              className="map-control"
              aria-label="Zoom in"
              disabled={zoomInDisabled}
              onClick={() => handleZoomButton(0.55)}
            >
              <Icon name="plus" size={19} strokeWidth={1.9} />
            </button>
            <span className="map-controls__divider" aria-hidden="true" />
            <button
              type="button"
              className="map-control"
              aria-label="Zoom out"
              disabled={zoomOutDisabled}
              onClick={() => handleZoomButton(-0.55)}
            >
              <Icon name="minus" size={19} strokeWidth={1.9} />
            </button>
            <span className="map-controls__divider" aria-hidden="true" />
            <button
              type="button"
              className={`map-control ${layerOpen ? 'is-active' : ''}`}
              aria-label="Map style and layers"
              aria-expanded={layerOpen}
              aria-haspopup="true"
              onClick={() => setLayerOpen((open) => !open)}
            >
              <Icon name="layers" size={18} strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </div>

      {/* Floating matte selected-flight card */}
      <motion.article
        ref={cardRef}
        className="flight-card"
        aria-label={`${selectedFlight.flightNumber}, ${selectedFlight.airlineName}, ${selectedFlight.origin} to ${selectedFlight.destination}`}
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 34, delay: 0.08 }}
      >
        <header className="flight-card__head">
          <div className="flight-card__identity">
            <AirlineLogo logo={selectedFlight.logo} code={selectedFlight.airlineCode} size="sm" />
            <span className="flight-card__flight">{selectedFlight.flightNumber}</span>
            <span className="flight-card__bar" aria-hidden="true">
              |
            </span>
            <span className="flight-card__airline">{selectedFlight.airlineName.toUpperCase()}</span>
          </div>
          <span className={`flight-status ${selectedFlight.status === 'delayed' ? 'is-delayed' : ''}`}>
            {selectedFlight.status === 'enroute' && <span className="flight-status__dot" aria-hidden="true" />}
            {selectedStatus}
          </span>
        </header>

        <RouteLine
          size="lg"
          origin={selectedFlight.origin}
          destination={selectedFlight.destination}
          originCity={selectedOrigin?.city}
          destinationCity={selectedDestination?.city}
          progress={selectedState.progress}
          className="flight-card__route"
        />

        <p className="flight-card__telemetry" aria-label={telemetry}>
          {telemetryItems.map((item) => (
            <span key={item} className="flight-card__telemetry-item">
              {item}
            </span>
          ))}
        </p>

        <div
          className="flight-card__progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPct}
          aria-label={`Flight progress ${progressPct}%`}
        >
          <div className="progress-track">
            <motion.span
              className="progress-track__fill"
              initial={{ width: 0 }}
              animate={{ width: `${progressPct}%` }}
              transition={{ type: 'spring', stiffness: 120, damping: 24 }}
            />
          </div>
        </div>

        <footer className="flight-card__foot">
          <span className="flight-card__terminal">
            {selectedFlight.terminal} <span aria-hidden="true">•</span> {selectedFlight.gate}
          </span>
          <span className="flight-card__pct">{progressPct}% flown</span>
        </footer>
      </motion.article>
    </div>
  );
}
