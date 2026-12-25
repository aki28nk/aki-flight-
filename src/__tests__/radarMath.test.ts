import { describe, expect, it } from 'vitest';
import { getAirport } from '../data/airports';
import {
  MAX_ZOOM,
  basePoint,
  fitCameraToRoute,
  lonLatFromBase,
  minZoomForWidth,
  nearestWorldCopy,
  normalizeCenter,
  panCamera,
  projectLonLat,
  unprojectScreen,
  wrapLon,
  zoomCameraAt,
} from '../utils/radarMath';

const MAA = getAirport('MAA')!;
const LHR = getAirport('LHR')!;
const SIZE = { width: 411, height: 729 };

describe('radar projection math', () => {
  it('round-trips lon/lat through base coordinates', () => {
    for (const [lon, lat] of [
      [80.1709, 12.9941],
      [-0.4543, 51.47],
      [-74.006, 40.7128],
      [151.2093, -33.8688],
    ]) {
      const base = basePoint(lon, lat);
      const back = lonLatFromBase(base);
      expect(back.lon).toBeCloseTo(lon, 6);
      expect(back.lat).toBeCloseTo(lat, 6);
    }
  });

  it('wraps longitudes and base x into their canonical ranges', () => {
    expect(wrapLon(190)).toBe(-170);
    expect(wrapLon(-190)).toBe(170);
    expect(wrapLon(540)).toBe(-180);
    const center = normalizeCenter({ x: 300, y: 0 });
    expect(center.x).toBeLessThan(256);
    expect(center.x).toBeGreaterThanOrEqual(-256);
  });

  it('chooses the nearest world copy across the antimeridian', () => {
    const tokyo = basePoint(139.69, 35.68);
    const near = nearestWorldCopy(tokyo, { x: -220, y: 0 });
    // Tokyo's canonical copy (~+198.7) is wrapped one world west to sit next to -220.
    expect(near.x).toBeCloseTo(tokyo.x - 512, 6);
    expect(Math.abs(near.x - -220)).toBeLessThanOrEqual(256);
    expect(near.x).toBeGreaterThan(-512);
    expect(near.x).toBeLessThan(-256);
  });
});

describe('camera fitting, zooming and panning', () => {
  const insets = { top: 150, bottom: 270 };

  it('fits both MAA and LHR inside the visible strip between header and flight card', () => {
    const camera = fitCameraToRoute(MAA, LHR, SIZE, insets);
    expect(camera.anchorY).toBeCloseTo(insets.top + (SIZE.height - insets.top - insets.bottom) / 2, 5);
    expect(camera.zoom).toBeGreaterThan(minZoomForWidth(SIZE.width) + 0.02);
    expect(camera.zoom).toBeLessThanOrEqual(2.9);

    const origin = projectLonLat(MAA.lon, MAA.lat, camera, SIZE.width);
    const dest = projectLonLat(LHR.lon, LHR.lat, camera, SIZE.width);
    for (const p of [origin, dest]) {
      expect(p.x).toBeGreaterThan(20);
      expect(p.x).toBeLessThan(SIZE.width - 20);
      expect(p.y).toBeGreaterThan(insets.top);
      expect(p.y).toBeLessThan(SIZE.height - insets.bottom);
    }
    // Origin sits south-east (right and lower) of London on this projection.
    expect(origin.x).toBeGreaterThan(dest.x);
    expect(origin.y).toBeGreaterThan(dest.y);
  });

  it('keeps the world wider than the viewport at minimum zoom', () => {
    const minZoom = minZoomForWidth(SIZE.width);
    expect(512 * 2 ** minZoom).toBeGreaterThanOrEqual(SIZE.width);
  });

  it('projects and unprojects back to the same lon/lat', () => {
    const camera = fitCameraToRoute(MAA, LHR, SIZE, insets);
    const point = projectLonLat(55.2708, 25.2048, camera, SIZE.width);
    const back = unprojectScreen(point.x, point.y, camera, SIZE.width);
    expect(back.lon).toBeCloseTo(55.2708, 4);
    expect(back.lat).toBeCloseTo(25.2048, 4);
  });

  it('zoomCameraAt keeps the world point under the pointer fixed and clamps zoom', () => {
    const camera = fitCameraToRoute(MAA, LHR, SIZE, insets);
    const px = 300;
    const py = 360;
    const before = unprojectScreen(px, py, camera, SIZE.width);
    const zoomed = zoomCameraAt(camera, 0.6, SIZE.width, px, py);
    const after = unprojectScreen(px, py, zoomed, SIZE.width);
    expect(zoomed.zoom).toBeCloseTo(camera.zoom + 0.6, 5);
    expect(after.lon).toBeCloseTo(before.lon, 4);
    expect(after.lat).toBeCloseTo(before.lat, 4);

    const maxed = zoomCameraAt(camera, 50, SIZE.width);
    expect(maxed.zoom).toBeLessThanOrEqual(MAX_ZOOM);
    const mined = zoomCameraAt(camera, -50, SIZE.width);
    expect(mined.zoom).toBeGreaterThanOrEqual(minZoomForWidth(SIZE.width) + 0.02 - 1e-9);
  });

  it('panCamera translates the camera inverse to the drag delta', () => {
    const camera = fitCameraToRoute(MAA, LHR, SIZE, insets);
    const start = { ...camera.center };
    const moved = panCamera(camera, 40, -20, start);
    const scale = 2 ** camera.zoom;
    expect(moved.center.x).toBeCloseTo(start.x - 40 / scale, 5);
    expect(moved.center.y).toBeCloseTo(start.y + 20 / scale, 5);
  });
});
