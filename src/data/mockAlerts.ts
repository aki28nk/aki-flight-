export type AlertKind = 'price-drop' | 'delay' | 'info';

export interface PriceAlert {
  id: string;
  kind: AlertKind;
  origin: string;
  destination: string;
  headline: string;
  detail: string;
  price?: number;
  dropPct?: number;
  delayMin?: number;
  flightNumber?: string;
  createdAt: string;
  unread: boolean;
}

export type WatchStatus = 'watching' | 'set-alert';

export interface WatchedRoute {
  id: string;
  origin: string;
  destination: string;
  fareINR: number;
  status: WatchStatus;
  trendPct: number;
  note: string;
  cabin: 'Economy' | 'Business' | 'First';
  passengers: number;
}

export interface NotificationSettings {
  priceDrops: boolean;
  flightStatus: boolean;
  liveActivities: boolean;
  weeklyDigest: boolean;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  priceDrops: true,
  flightStatus: true,
  liveActivities: true,
  weeklyDigest: false,
};

export const NOTIFICATION_COPY: {
  key: keyof NotificationSettings;
  title: string;
  description: string;
}[] = [
  { key: 'priceDrops', title: 'Price drop alerts', description: 'When a watched fare falls below your target' },
  { key: 'flightStatus', title: 'Flight status & delays', description: 'Gate changes, delays and cancellations' },
  { key: 'liveActivities', title: 'Live tracking updates', description: 'Keep tracked flights visible in notifications' },
  { key: 'weeklyDigest', title: 'Weekly forecast digest', description: 'A summary of your saved routes' },
];
