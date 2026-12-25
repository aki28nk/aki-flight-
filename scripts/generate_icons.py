#!/usr/bin/env python3
"""
Generates Vaanam's monochrome PWA icons (pure Python, no Pillow needed).

Design: AMOLED black tile, hairline dot grid, a rising flight path that turns
from dots into a solid white arc, with a paper-plane dart at its head.

Usage: python3 scripts/generate_icons.py
Outputs:
  public/icons/icon-512.png
  public/icons/icon-192.png
  public/icons/apple-touch-icon.png   (180x180)
"""
from __future__ import annotations

import math
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

# Cubic Bézier flight path in normalised [0, 1] coordinates (y grows downward).
P0 = (0.170, 0.775)
P1 = (0.300, 0.520)
P2 = (0.520, 0.190)
P3 = (0.820, 0.215)

BG = (5, 5, 6)
DOT_GRID = (27, 27, 31)
WHITE = (255, 255, 255)


def bezier(t: float) -> tuple[float, float]:
    mt = 1.0 - t
    x = mt**3 * P0[0] + 3 * mt**2 * t * P1[0] + 3 * mt * t**2 * P2[0] + t**3 * P3[0]
    y = mt**3 * P0[1] + 3 * mt**2 * t * P1[1] + 3 * mt * t**2 * P2[1] + t**3 * P3[1]
    return x, y


def bezier_tangent(t: float) -> tuple[float, float]:
    mt = 1.0 - t
    dx = 3 * mt**2 * (P1[0] - P0[0]) + 6 * mt * t * (P2[0] - P1[0]) + 3 * t**2 * (P3[0] - P2[0])
    dy = 3 * mt**2 * (P1[1] - P0[1]) + 6 * mt * t * (P2[1] - P1[1]) + 3 * t**2 * (P3[1] - P2[1])
    length = math.hypot(dx, dy) or 1.0
    return dx / length, dy / length


# Solid stroke: polyline sampled from t = 0.42 → 0.885.
STROKE_POINTS = [bezier(0.42 + (0.885 - 0.42) * i / 48) for i in range(49)]
STROKE_HALF = 0.041

# Dots growing out of the origin marker.
DOTS = [
    (0.000, 0.034),
    (0.075, 0.023),
    (0.150, 0.028),
    (0.235, 0.032),
    (0.325, 0.037),
]

# Paper plane dart (local coords, tip pointing +x).
PLANE_T = 0.955
PLANE_CENTER = bezier(PLANE_T)
_tx, _ty = bezier_tangent(PLANE_T)
PLANE_SCALE = 0.205
PLANE_LOCAL = [
    (0.62, 0.00),
    (-0.36, -0.44),
    (-0.15, 0.00),
    (-0.36, 0.38),
]


def rotate(x: float, y: float, angle: float) -> tuple[float, float]:
    c, s = math.cos(angle), math.sin(angle)
    return x * c - y * s, x * s + y * c


_angle = math.atan2(_ty, _tx)
PLANE_POLY = []
for _lx, _ly in PLANE_LOCAL:
    _rx, _ry = rotate(_lx * PLANE_SCALE, _ly * PLANE_SCALE, _angle)
    PLANE_POLY.append((PLANE_CENTER[0] + _rx, PLANE_CENTER[1] + _ry))


def clamp01(v: float) -> float:
    return 0.0 if v < 0.0 else 1.0 if v > 1.0 else v


def dist_segment(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> float:
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    denom = vx * vx + vy * vy
    t = 0.0 if denom == 0 else max(0.0, min(1.0, (wx * vx + wy * vy) / denom))
    dx, dy = px - (ax + vx * t), py - (ay + vy * t)
    return math.hypot(dx, dy)


def point_in_poly(px: float, py: float, poly: list[tuple[float, float]]) -> bool:
    inside = False
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        if (y1 > py) != (y2 > py):
            x_cross = x1 + (py - y1) * (x2 - x1) / (y2 - y1)
            if px < x_cross:
                inside = not inside
    return inside


def poly_sdf(px: float, py: float, poly: list[tuple[float, float]]) -> float:
    """Signed distance (normalised units) to a simple polygon."""
    best = 1e9
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        d = dist_segment(px, py, x1, y1, x2, y2)
        if d < best:
            best = d
    return -best if point_in_poly(px, py, poly) else best


def render(size: int) -> bytearray:
    """Render an RGBA PNG image buffer at `size` px (with 2×2 supersampling)."""
    grid_step = 1.0 / 16.0
    grid_radius = 0.0042
    ss = 2
    pixel = bytearray(size * size * 4)
    inv = 1.0 / size

    for py in range(size):
        for px in range(size):
            r_acc = g_acc = b_acc = 0.0
            for sy in range(ss):
                for sx in range(ss):
                    x = (px + (sx + 0.5) / ss) * inv
                    y = (py + (sy + 0.5) / ss) * inv

                    # Start with the AMOLED background.
                    r, g, b = BG

                    # Subtle dot grid.
                    gx = (x % grid_step) - grid_step / 2
                    gy = (y % grid_step) - grid_step / 2
                    # centre the grid: dots at (k + 0.5) * step
                    gx2 = (x - grid_step / 2) % grid_step - grid_step / 2
                    gy2 = (y - grid_step / 2) % grid_step - grid_step / 2
                    if math.hypot(gx2, gy2) < grid_radius:
                        r, g, b = DOT_GRID

                    # White composition (coverage in 0..1).
                    cov = 0.0

                    # Origin dot + trailing dots.
                    for t, radius in DOTS:
                        cx, cy = bezier(t)
                        d = math.hypot(x - cx, y - cy) - radius
                        c = clamp01(0.5 - d * size * 0.9)
                        if c > cov:
                            cov = c

                    # Solid stroke (capsule chain).
                    best = 1e9
                    for i in range(len(STROKE_POINTS) - 1):
                        ax, ay = STROKE_POINTS[i]
                        bx, by = STROKE_POINTS[i + 1]
                        d = dist_segment(x, y, ax, ay, bx, by)
                        if d < best:
                            best = d
                    c = clamp01(0.5 - (best - STROKE_HALF) * size)
                    if c > cov:
                        cov = c

                    # Paper plane dart.
                    d = poly_sdf(x, y, PLANE_POLY)
                    c = clamp01(0.5 - d * size)
                    if c > cov:
                        cov = c

                    r = r + (WHITE[0] - r) * cov
                    g = g + (WHITE[1] - g) * cov
                    b = b + (WHITE[2] - b) * cov
                    r_acc += r
                    g_acc += g
                    b_acc += b

            samples = ss * ss
            idx = (py * size + px) * 4
            pixel[idx] = int(round(r_acc / samples))
            pixel[idx + 1] = int(round(g_acc / samples))
            pixel[idx + 2] = int(round(b_acc / samples))
            pixel[idx + 3] = 255

    # Unused helper variables are kept for clarity of the grid maths.
    _ = gx, gy
    return pixel


def write_png(path: Path, size: int, rgba: bytearray) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = bytearray()
    stride = size * 4
    for row in range(size):
        raw.append(0)  # filter type: None
        raw.extend(rgba[row * stride : (row + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)  # 8-bit RGBA
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)


def main() -> None:
    targets = [
        ("icon-512.png", 512),
        ("icon-192.png", 192),
        ("apple-touch-icon.png", 180),
    ]
    for name, size in targets:
        rgba = render(size)
        write_png(OUT / name, size, rgba)
        print(f"wrote public/icons/{name} ({size}x{size})")


if __name__ == "__main__":
    main()
