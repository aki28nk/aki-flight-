import { forwardRef, memo } from 'react';
import radarGeo from '../../data/radarGeo.generated.json';
import type { MapLayerId } from '../../state/types';

interface RadarWorldProps {
  layer: MapLayerId;
}

/**
 * Static 2D Mercator world rendered in base coordinates (512px world at zoom 0).
 * A single parent <g> receives translate/scale from the map camera every frame,
 * so panning and zooming never rebuild these paths. World copies at ±512px
 * keep panning seamless across the antimeridian.
 */
export const RadarWorld = memo(
  forwardRef<SVGGElement, RadarWorldProps>(function RadarWorld({ layer }, ref) {
    const offsets = [-radarGeo.worldSize, 0, radarGeo.worldSize];

    return (
      <svg className="radar-world" data-layer={layer} aria-hidden="true" focusable="false">
        <defs>
          <pattern id="radar-terrain-dots" width="6" height="6" patternUnits="userSpaceOnUse">
            <circle cx="1.3" cy="1.3" r="0.9" fill="#FFFFFF" />
          </pattern>
        </defs>
        <g ref={ref}>
          {offsets.map((offset) => (
            <g key={offset} transform={`translate(${offset} 0)`}>
              <path className="radar-graticule" d={radarGeo.graticule} />
              <path className="radar-land" d={radarGeo.land} />
              <path className="radar-land-dots" d={radarGeo.land} />
              <path className="radar-borders" d={radarGeo.borders} />
            </g>
          ))}
        </g>
      </svg>
    );
  }),
);
