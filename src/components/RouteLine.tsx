import { clamp } from '../utils/format';
import { Icon } from './Icon';

interface RouteLineProps {
  origin: string;
  destination: string;
  originCity?: string;
  destinationCity?: string;
  /** 0–1 portion of the journey completed; positions the plane on the dotted track. */
  progress?: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function RouteLine({
  origin,
  destination,
  originCity,
  destinationCity,
  progress = 0.5,
  size = 'md',
  className,
}: RouteLineProps) {
  const pct = clamp(progress, 0.05, 0.95) * 100;

  return (
    <div className={`route-line route-line--${size} ${className ?? ''}`} aria-label={`${origin} to ${destination}`}>
      <div className="route-line__end">
        <span className="route-line__code">{origin}</span>
        {originCity && <span className="route-line__city">{originCity}</span>}
      </div>
      <div className="route-line__track" aria-hidden="true">
        <span className="route-line__plane" style={{ left: `${pct.toFixed(2)}%` }}>
          <Icon name="plane" size={size === 'lg' ? 15 : size === 'sm' ? 10 : 12} />
        </span>
      </div>
      <div className="route-line__end route-line__end--right">
        <span className="route-line__code">{destination}</span>
        {destinationCity && <span className="route-line__city">{destinationCity}</span>}
      </div>
    </div>
  );
}
