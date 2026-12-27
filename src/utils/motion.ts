/**
 * Vaanam's plane glyph is drawn nose-up (0° = north). Given a screen-space
 * motion vector (x right, y down), return the clockwise rotation in degrees
 * that points the nose along the direction of travel.
 */
export function planeHeadingForMotion(dx: number, dy: number): number {
  if (dx === 0 && dy === 0) return 90;
  return (Math.atan2(dy, dx) * 180) / Math.PI + 90;
}

/** Normalize a compass bearing (clockwise from north) into [0, 360). */
export function normalizeBearing(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  return ((deg % 360) + 360) % 360;
}
