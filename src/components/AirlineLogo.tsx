import { AIRLINE_LOGO_PATHS, type AirlineLogoKey } from '../data/airlineLogos';

interface AirlineLogoProps {
  logo: AirlineLogoKey;
  code: string;
  size?: 'sm' | 'md' | 'lg';
  /** Show just the mark without the surrounding tile. */
  bare?: boolean;
  className?: string;
}

/**
 * Monochrome airline identity tile. Uses real carrier marks (Simple Icons) when
 * bundled; falls back to a crisp two-letter monogram for other carriers.
 */
export function AirlineLogo({ logo, code, size = 'md', bare = false, className }: AirlineLogoProps) {
  const mark = logo !== 'generic' ? AIRLINE_LOGO_PATHS[logo] : null;
  const initials = code.replace(/[^A-Z0-9]/gi, '').slice(0, 2).toUpperCase() || '✈';

  const content = mark ? (
    <svg viewBox="0 0 24 24" className="airline-logo__svg" role="img" aria-label={`${mark.title} logo`}>
      <path d={mark.path} fill="currentColor" />
    </svg>
  ) : (
    <span className="airline-logo__monogram" aria-label={`${code} logo`}>
      {initials}
    </span>
  );

  if (bare) return <span className={`airline-logo airline-logo--bare ${className ?? ''}`}>{content}</span>;

  return <span className={`airline-logo airline-logo--${size} ${mark ? '' : 'airline-logo--monogram'} ${className ?? ''}`}>{content}</span>;
}
