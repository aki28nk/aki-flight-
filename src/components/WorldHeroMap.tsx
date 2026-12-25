import { useMemo } from 'react';
import countries110m from 'world-atlas/countries-110m.json';
import { feature } from 'topojson-client';
import { geoNaturalEarth1, geoPath, type GeoPermissibleObjects } from 'd3-geo';
import { MAA_COORDS, LHR_COORDS } from './mapCoords';

const W = 350;
const H = 166;

type TopologyLike = Parameters<typeof feature>[0];
type GeometryLike = Parameters<typeof feature>[1];

function projectLonLat(lon: number, lat: number, project: (coords: [number, number]) => [number, number] | null) {
  return project([lon, lat]) ?? [0, 0];
}

const PLANE_PATH =
  'M12 2c1 0 1.75 1.65 1.75 3.65v4.05l7.25 4.55v2.1l-7.25-2.3v4.25l2.2 1.7V22L12 21.3 8.05 22v-1.9l2.2-1.7v-4.25L3 16.45v-2.1l7.25-4.55V5.65C10.25 3.65 11 2 12 2Z';

function HeroMapGeometry() {
  const geometry = useMemo(() => {
    const topology = countries110m as unknown as TopologyLike;
    const objects = (countries110m as unknown as { objects: { countries: GeometryLike } }).objects;
    const land = feature(topology, objects.countries) as unknown as GeoPermissibleObjects;

    const projection = geoNaturalEarth1().fitExtent(
      [
        [8, 10],
        [W - 8, H - 24],
      ],
      { type: 'Sphere' },
    );
    const path = geoPath(projection);
    const landPath = path(land) ?? '';

    const project = (coords: [number, number]) => projection(coords);
    const from = projectLonLat(LHR_COORDS.lon, LHR_COORDS.lat, project as (c: [number, number]) => [number, number] | null);
    const to = projectLonLat(MAA_COORDS.lon, MAA_COORDS.lat, project as (c: [number, number]) => [number, number] | null);

    // Curved flight arc: quadratic Bézier rising high above the two cities.
    const controlX = (from[0] + to[0]) / 2 - 6;
    const controlY = Math.min(from[1], to[1]) - 54;
    const arc = `M ${from[0].toFixed(1)} ${from[1].toFixed(1)} Q ${controlX.toFixed(1)} ${controlY.toFixed(1)} ${to[0].toFixed(1)} ${to[1].toFixed(1)}`;

    // Plane sits a little past the midpoint of the arc.
    const t = 0.56;
    const planeX = (1 - t) ** 2 * from[0] + 2 * (1 - t) * t * controlX + t ** 2 * to[0];
    const planeY = (1 - t) ** 2 * from[1] + 2 * (1 - t) * t * controlY + t ** 2 * to[1];
    const tangentX = 2 * (1 - t) * (controlX - from[0]) + 2 * t * (to[0] - controlX);
    const tangentY = 2 * (1 - t) * (controlY - from[1]) + 2 * t * (to[1] - controlY);
    const angle = (Math.atan2(tangentY, tangentX) * 180) / Math.PI + 90;

    return { landPath, from, to, arc, planeX, planeY, angle };
  }, []);

  return { ...geometry };
}

export function WorldHeroMap() {
  const { landPath, from, to, arc, planeX, planeY, angle } = HeroMapGeometry();

  return (
    <div className="hero-map" aria-label="World map showing a live flight arc from Chennai MAA to London LHR">
      <div className="hero-map__meta">
        <span className="hero-map__tag">SKY VIEW</span>
        <span className="hero-map__distance">MAA → LHR · 7,240 KM</span>
      </div>
      <svg
        className="hero-map__svg"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-hidden="true"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <pattern id="hero-ocean-dots" width="7" height="7" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="0.65" fill="#242428" />
          </pattern>
          <radialGradient id="hero-arc-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
          <filter id="hero-plane-glow" x="-120%" y="-120%" width="340%" height="340%">
            <feGaussianBlur stdDeviation="3.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* dotted ocean field */}
        <rect x="0" y="0" width={W} height={H} fill="url(#hero-ocean-dots)" opacity="0.85" />

        {/* world landmasses */}
        <path d={landPath} fill="#1B1B1F" stroke="#2A2A2F" strokeWidth="0.5" strokeLinejoin="round" />

        {/* soft glow under the route */}
        <path d={arc} fill="none" stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="8" strokeLinecap="round" />

        {/* curved flight arc */}
        <path
          className="hero-map__arc"
          d={arc}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray="360"
          strokeDashoffset="360"
        />
        <path
          className="hero-map__arc-flow"
          d={arc}
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.55"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeDasharray="1 9"
        />

        {/* origin + destination markers */}
        <g>
          <circle cx={from[0]} cy={from[1]} r="8" fill="#FFFFFF" opacity="0.12" className="hero-map__pulse" />
          <circle cx={from[0]} cy={from[1]} r="3" fill="#FFFFFF" />
          <rect x={from[0] - 20} y={from[1] + 8} width="40" height="16" rx="8" fill="#0A0A0B" stroke="#34343A" strokeWidth="0.8" />
          <text x={from[0]} y={from[1] + 19} textAnchor="middle" className="hero-map__code">
            LHR
          </text>
        </g>
        <g>
          <circle cx={to[0]} cy={to[1]} r="8" fill="#FFFFFF" opacity="0.12" className="hero-map__pulse hero-map__pulse--late" />
          <circle cx={to[0]} cy={to[1]} r="3" fill="#FFFFFF" />
          <rect x={to[0] - 18} y={to[1] + 8} width="36" height="16" rx="8" fill="#0A0A0B" stroke="#34343A" strokeWidth="0.8" />
          <text x={to[0]} y={to[1] + 19} textAnchor="middle" className="hero-map__code">
            MAA
          </text>
        </g>

        {/* crisp white airplane following the arc */}
        <circle cx={planeX} cy={planeY} r="20" fill="url(#hero-arc-glow)" />
        <g transform={`translate(${planeX} ${planeY}) rotate(${angle}) translate(-12 -12) scale(1.08)`} filter="url(#hero-plane-glow)">
          <path d={PLANE_PATH} fill="#FFFFFF" />
        </g>
      </svg>
      <span className="hero-map__fade" aria-hidden="true" />
    </div>
  );
}
