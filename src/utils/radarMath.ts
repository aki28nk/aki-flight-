import type { Airport } from '../data/airports';

/**
 * Flat 2D Mercator camera math for the live radar map.
 *
 * Base coordinates: lon/lat projected with a Mercator scale of 512 / 2π at
 * zoom 0, centred on (0°, 0°). A camera then maps base coordinates to screen:
 *
 *   screen.x = width / 2 + 2^zoom * (base.x - center.x)
 *   screen.y = anchorY  + 2^zoom * (base.y - center.y)
 *
 * `anchorY` is the vertical focal line (between the header and the flight
 * card) that the camera centre is pinned to, so fitted routes stay in the
 * visible strip of the map.
 */

export const WORLD_SIZE = 512;
export const WORLD_HALF = WORLD_SIZE / 2;
export const BASE_SCALE = WORLD_SIZE / (2 * Math.PI);
export const MIN_LAT = -80;
export const MAX_LAT = 80;

export interface Point {
  x: number;
  y: number;
}

export interface Camera {
  /** Base-coordinate point pinned to the screen focal line (width / 2, anchorY). */
  center: Point;
  /** 2^zoom = screen pixels per base unit; zoom 0 shows the world 512px wide. */
  zoom: number;
  anchorY: number;
}

export interface MapSize {
  width: number;
  height: number;
}

export function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/** Project lon/lat (degrees) into base coordinates. North is negative y. */
export function basePoint(lon: number, lat: number): Point {
  const x = degToRad(lon) * BASE_SCALE;
  const clampedLat = clampNumber(lat, -85, 85);
  const mercY = Math.log(Math.tan(Math.PI / 4 + degToRad(clampedLat) / 2));
  return { x, y: -mercY * BASE_SCALE };
}

export function lonLatFromBase(point: Point): { lon: number; lat: number } {
  const lon = radToDeg(point.x / BASE_SCALE);
  const mercY = -point.y / BASE_SCALE;
  const lat = radToDeg(2 * Math.atan(Math.exp(mercY)) - Math.PI / 2);
  return { lon, lat };
}

/** Wrap a base x coordinate into [-256, 256). */
export function wrapBaseX(x: number): number {
  return ((((x + WORLD_HALF) % WORLD_SIZE) + WORLD_SIZE) % WORLD_SIZE) - WORLD_HALF;
}

/** Clamp the camera centre to reasonable latitudes and wrap longitude. */
export function normalizeCenter(center: Point): Point {
  const latLimit = -basePoint(0, MAX_LAT).y; // positive base-y magnitude at +80°
  return {
    x: wrapBaseX(center.x),
    y: clampNumber(center.y, -latLimit, latLimit),
  };
}

/** Base coordinate shifted by whole worlds to sit closest to `reference.x`. */
export function nearestWorldCopy(base: Point, reference: Point): Point {
  let x = base.x;
  while (x - reference.x > WORLD_HALF) x -= WORLD_SIZE;
  while (x - reference.x < -WORLD_HALF) x += WORLD_SIZE;
  return { x, y: base.y };
}

export function zoomFromScale(scale: number): number {
  return Math.log2(scale);
}

export function scaleFromZoom(zoom: number): number {
  return 2 ** zoom;
}

export function minZoomForWidth(width: number): number {
  // Keep the world at least as wide as the viewport so edges never show.
  return Math.log2(Math.max(width, 200) / WORLD_SIZE);
}

export const MAX_ZOOM = 4.2;

/** Project a base coordinate into screen pixels. */
export function projectBase(base: Point, camera: Camera, width: number): Point {
  const scale = scaleFromZoom(camera.zoom);
  return {
    x: width / 2 + scale * (base.x - camera.center.x),
    y: camera.anchorY + scale * (base.y - camera.center.y),
  };
}

/** Project lon/lat into screen pixels, choosing the nearest wrapped world copy. */
export function projectLonLat(lon: number, lat: number, camera: Camera, width: number): Point {
  const base = nearestWorldCopy(basePoint(lon, lat), camera.center);
  return projectBase(base, camera, width);
}

/** Convert a screen point back to lon/lat for the current camera. */
export function unprojectScreen(x: number, y: number, camera: Camera, width: number): { lon: number; lat: number } {
  const scale = scaleFromZoom(camera.zoom);
  const base = {
    x: camera.center.x + (x - width / 2) / scale,
    y: camera.center.y + (y - camera.anchorY) / scale,
  };
  const { lon, lat } = lonLatFromBase(base);
  return { lon: wrapLon(lon), lat };
}

export function wrapLon(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

export interface FitInsets {
  top: number;
  bottom: number;
}

/**
 * Fit the camera around a route so both airports sit inside the visible strip
 * between the overlay header (`top`) and the selected-flight card (`bottom`).
 */
export function fitCameraToRoute(
  origin: Pick<Airport, 'lon' | 'lat'>,
  destination: Pick<Airport, 'lon' | 'lat'>,
  size: MapSize,
  insets: FitInsets,
): Camera {
  const { width, height } = size;
  const availableWidth = Math.max(100, width - 60);
  const availableHeight = Math.max(96, height - insets.top - insets.bottom - 24);
  const anchorY = insets.top + (height - insets.top - insets.bottom) / 2;

  const a = basePoint(origin.lon, origin.lat);
  let b = basePoint(destination.lon, destination.lat);
  // Unwrap across the antimeridian so the route takes the short way round.
  if (b.x - a.x > WORLD_HALF) b = { x: b.x - WORLD_SIZE, y: b.y };
  if (a.x - b.x > WORLD_HALF) b = { x: b.x + WORLD_SIZE, y: b.y };

  const dx = Math.abs(b.x - a.x);
  const dy = Math.abs(b.y - a.y);
  const idealScale = Math.min(availableWidth / Math.max(dx, 4), availableHeight / Math.max(dy, 4));
  const minZoom = Math.max(minZoomForWidth(width) + 0.03, 0.25);
  const zoom = clampNumber(zoomFromScale(idealScale), minZoom, 2.9);

  const center = normalizeCenter({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  return { center, zoom, anchorY };
}

/** Zoom keeping the world point under (px, py) fixed on screen. */
export function zoomCameraAt(camera: Camera, deltaZoom: number, width: number, px?: number, py?: number): Camera {
  const scale = scaleFromZoom(camera.zoom);
  const anchorX = px ?? width / 2;
  const anchorY = py ?? camera.anchorY;
  const baseAtPointer = {
    x: camera.center.x + (anchorX - width / 2) / scale,
    y: camera.center.y + (anchorY - camera.anchorY) / scale,
  };
  const nextZoom = clampNumber(camera.zoom + deltaZoom, minZoomForWidth(width) + 0.02, MAX_ZOOM);
  const nextScale = scaleFromZoom(nextZoom);
  const nextCenter = normalizeCenter({
    x: baseAtPointer.x - (anchorX - width / 2) / nextScale,
    y: baseAtPointer.y - (anchorY - camera.anchorY) / nextScale,
  });
  return { center: nextCenter, zoom: nextZoom, anchorY: camera.anchorY };
}

/** Pan the camera by a screen-space pixel delta (dragging the map). */
export function panCamera(camera: Camera, dxPixels: number, dyPixels: number, startCenter: Point): Camera {
  const scale = scaleFromZoom(camera.zoom);
  const center = normalizeCenter({
    x: startCenter.x - dxPixels / scale,
    y: startCenter.y - dyPixels / scale,
  });
  return { ...camera, center };
}

/** Percentage along a great-circle route → base point unwrapped from `originBase`. */
export function routeBasePoint(
  lon: number,
  lat: number,
  referenceX: number,
): Point {
  let x = basePoint(lon, lat).x;
  while (x - referenceX > WORLD_HALF) x -= WORLD_SIZE;
  while (x - referenceX < -WORLD_HALF) x += WORLD_SIZE;
  return { x, y: basePoint(lon, lat).y };
}
