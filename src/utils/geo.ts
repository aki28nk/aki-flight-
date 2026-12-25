import { geoInterpolate } from 'd3-geo';
import type { Airport } from '../data/airports';

export interface LatLon {
  lat: number;
  lon: number;
}

export type RoutePoint = readonly [lon: number, lat: number];

/** Spherical linear interpolation between two coordinates (great-circle path). */
export function interpolateGreatCircle(a: LatLon, b: LatLon, t: number): LatLon {
  const [lon, lat] = geoInterpolate([a.lon, a.lat], [b.lon, b.lat])(Math.min(1, Math.max(0, t)));
  return { lat, lon };
}

export function buildGreatCircle(a: LatLon, b: LatLon, segments = 72): RoutePoint[] {
  const points: RoutePoint[] = [];
  for (let i = 0; i <= segments; i += 1) {
    const point = interpolateGreatCircle(a, b, i / segments);
    points.push([point.lon, point.lat] as const);
  }
  return points;
}

export function routeBetween(origin: Airport, destination: Airport): RoutePoint[] {
  return buildGreatCircle(origin, destination, 72);
}

/** Integer screen-space bearing in degrees, 0 = north, clockwise. */
export function screenBearing(from: { x: number; y: number }, to: { x: number; y: number }): number {
  return (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI + 90;
}
