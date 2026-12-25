import type { CSSProperties, ReactNode } from 'react';

export type IconName =
  | 'search'
  | 'prices'
  | 'map'
  | 'bell'
  | 'bell-ring'
  | 'settings'
  | 'swap'
  | 'calendar'
  | 'passengers'
  | 'seat'
  | 'plane'
  | 'arrow-right'
  | 'arrow-up-right'
  | 'chevron-right'
  | 'chevron-down'
  | 'chevron-left'
  | 'plus'
  | 'minus'
  | 'layers'
  | 'check'
  | 'star'
  | 'clock'
  | 'eye'
  | 'close'
  | 'trash'
  | 'trend-down'
  | 'trend-up'
  | 'refresh'
  | 'radar'
  | 'globe'
  | 'sparkle'
  | 'info';

interface IconProps {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  className?: string;
  style?: CSSProperties;
}

function iconContent(name: IconName): ReactNode {
  switch (name) {
    case 'search':
      return (
        <>
          <circle cx="11" cy="11" r="7" />
          <path d="m16.4 16.4 4.6 4.6" />
        </>
      );
    case 'prices':
      return (
        <>
          <path d="M12 2.5v19" />
          <path d="M17 6.6c0-2-2.2-3.4-5-3.4s-5 1.4-5 3.4 2 3 5 3.6 5 1.6 5 3.6-2.2 3.4-5 3.4-5-1.4-5-3.4" />
        </>
      );
    case 'map':
      return (
        <>
          <path d="M9 4 3 6.2v14L9 18l6 2 6-2.2v-14L15 6 9 4Z" />
          <path d="M9 4v14M15 6v14" />
        </>
      );
    case 'bell':
      return (
        <>
          <path d="M18 8.5a6 6 0 0 0-12 0c0 6.5-2.8 6.5-2.8 8.5h17.6c0-2-2.8-2-2.8-8.5Z" />
          <path d="M10.2 20.5a2 2 0 0 0 3.6 0" />
        </>
      );
    case 'bell-ring':
      return (
        <>
          <path d="M18 8.5a6 6 0 0 0-12 0c0 6.5-2.8 6.5-2.8 8.5h17.6c0-2-2.8-2-2.8-8.5Z" />
          <path d="M10.2 20.5a2 2 0 0 0 3.6 0" />
          <path d="M3.2 3.6A9.5 9.5 0 0 0 1.5 8M20.8 3.6A9.5 9.5 0 0 1 22.5 8" />
        </>
      );
    case 'settings':
      return (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </>
      );
    case 'swap':
      return (
        <>
          <path d="M7 20V4M3.5 7.5 7 4l3.5 3.5" />
          <path d="M17 4v16M13.5 16.5 17 20l3.5-3.5" />
        </>
      );
    case 'calendar':
      return (
        <>
          <rect x="3" y="5" width="18" height="16" rx="3.2" />
          <path d="M8 3v4M16 3v4M3 10h18" />
        </>
      );
    case 'passengers':
      return (
        <>
          <circle cx="9" cy="8" r="3.2" />
          <path d="M2.6 20c.6-3.3 3.2-5.2 6.4-5.2s5.8 1.9 6.4 5.2" />
          <path d="M15.8 5.3a3.2 3.2 0 0 1 0 5.4M17.4 14.9c2.2.6 3.6 2.3 4 5.1" />
        </>
      );
    case 'seat':
      return (
        <>
          <path d="M6 11V8.2A2.2 2.2 0 0 1 8.2 6h7.6A2.2 2.2 0 0 1 18 8.2V11" />
          <path d="M4.5 11.2a2 2 0 0 1 2 2V14h11v-.8a2 2 0 1 1 4 0V17H2.5v-3.8a2 2 0 0 1 2-2Z" />
          <path d="M6 17v3M18 17v3" />
        </>
      );
    case 'plane':
      return (
        <path
          d="M12 2c1 0 1.75 1.65 1.75 3.65v4.05l7.25 4.55v2.1l-7.25-2.3v4.25l2.2 1.7V22L12 21.3 8.05 22v-1.9l2.2-1.7v-4.25L3 16.45v-2.1l7.25-4.55V5.65C10.25 3.65 11 2 12 2Z"
          fill="currentColor"
          stroke="none"
        />
      );
    case 'arrow-right':
      return <path d="M4.5 12h15M13.5 6l6 6-6 6" />;
    case 'arrow-up-right':
      return <path d="M7 17 17 7M8 7h9v9" />;
    case 'chevron-right':
      return <path d="m9 5.5 6.5 6.5L9 18.5" />;
    case 'chevron-down':
      return <path d="m5.5 9 6.5 6.5L18.5 9" />;
    case 'chevron-left':
      return <path d="M15 5.5 8.5 12 15 18.5" />;
    case 'plus':
      return <path d="M12 5v14M5 12h14" />;
    case 'minus':
      return <path d="M5 12h14" />;
    case 'layers':
      return (
        <>
          <path d="m12 3 9 5-9 5-9-5 9-5Z" />
          <path d="m3 12.5 9 5 9-5M3 17l9 5 9-5" />
        </>
      );
    case 'check':
      return <path d="m5 12.5 4.4 4.4L19 7.4" />;
    case 'star':
      return (
        <path
          d="m12 2.7 2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.1l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8L12 2.7Z"
          fill="currentColor"
          stroke="none"
        />
      );
    case 'clock':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5.2l3.3 2" />
        </>
      );
    case 'eye':
      return (
        <>
          <path d="M2.5 12S6.1 5.5 12 5.5 21.5 12 21.5 12 17.9 18.5 12 18.5 2.5 12 2.5 12Z" />
          <circle cx="12" cy="12" r="2.8" />
        </>
      );
    case 'close':
      return <path d="M6 6l12 12M18 6 6 18" />;
    case 'trash':
      return (
        <>
          <path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" />
          <path d="M10 11v5M14 11v5" />
        </>
      );
    case 'trend-down':
      return (
        <>
          <path d="m3 7 6 6 4.2-4.2L21 16.6" />
          <path d="M15.5 17H21v-5.5" />
        </>
      );
    case 'trend-up':
      return (
        <>
          <path d="m3 17 6-6 4.2 4.2L21 7.4" />
          <path d="M15.5 7H21v5.5" />
        </>
      );
    case 'refresh':
      return (
        <>
          <path d="M20.5 12a8.5 8.5 0 1 1-2.6-6.1" />
          <path d="M20.5 4v5h-5" />
        </>
      );
    case 'radar':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="5" />
          <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
          <path d="m12 12 5.8-5.8" />
        </>
      );
    case 'globe':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.6 2.5 4 5.5 4 9s-1.4 6.5-4 9c-2.6-2.5-4-5.5-4-9s1.4-6.5 4-9Z" />
        </>
      );
    case 'sparkle':
      return (
        <>
          <path d="M12 2.5c.6 5.2 2.3 7 7.5 7.5-5.2.6-6.9 2.3-7.5 7.5-.6-5.2-2.3-6.9-7.5-7.5 5.2-.5 6.9-2.3 7.5-7.5Z" />
          <path d="M19 15.5c.3 2.2 1 2.9 3 3.2-2 .3-2.7 1-3 3.1-.3-2.1-1-2.8-3-3.1 2-.3 2.7-1 3-3.2Z" />
        </>
      );
    case 'info':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5.5M12 7.5v.2" />
        </>
      );
    default:
      return null;
  }
}

export function Icon({ name, size = 20, strokeWidth = 1.7, className, style }: IconProps) {
  return (
    <svg
      className={className}
      style={style}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {iconContent(name)}
    </svg>
  );
}
