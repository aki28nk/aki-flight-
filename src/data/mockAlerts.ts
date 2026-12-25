export type AlertKind = 'price-drop' | 'delay';

export interface PriceAlert {
  id: string;
  kind: AlertKind;
  origin: string;
  destination: string;
  /** Headline body without the route/kicker, e.g. "Price dropped to ₹48,200 (-12%)" */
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

export function createDemoAlerts(now = new Date()): PriceAlert[] {
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();
  return [
    {
      id: 'alert-maa-lhr-drop',
      kind: 'price-drop',
      origin: 'MAA',
      destination: 'LHR',
      headline: 'Price dropped to ₹48,200 (-12%)',
      detail: 'Air India AI 129 · Economy · non-stop',
      price: 48200,
      dropPct: 12,
      createdAt: ago(2),
      unread: true,
    },
    {
      id: 'alert-blr-dxb-delay',
      kind: 'delay',
      origin: 'BLR',
      destination: 'DXB',
      headline: 'Delayed 20m • Flight EK 565',
      detail: 'Now departs 05:05 from Gate 8',
      delayMin: 20,
      flightNumber: 'EK 565',
      createdAt: ago(18),
      unread: true,
    },
    {
      id: 'alert-maa-sin-drop',
      kind: 'price-drop',
      origin: 'MAA',
      destination: 'SIN',
      headline: 'Price dropped to ₹18,400 (-8%)',
      detail: 'IndiGo 6E 1003 · Economy · non-stop',
      price: 18400,
      dropPct: 8,
      createdAt: ago(64),
      unread: true,
    },
    {
      id: 'alert-bom-jfk-drop',
      kind: 'price-drop',
      origin: 'BOM',
      destination: 'JFK',
      headline: 'Price dropped to ₹78,000 (-6%)',
      detail: 'Air India AI 119 · Economy · non-stop',
      price: 78000,
      dropPct: 6,
      createdAt: ago(188),
      unread: false,
    },
  ];
}

export const DEMO_WATCHED_ROUTES: WatchedRoute[] = [
  {
    id: 'watch-maa-sin',
    origin: 'MAA',
    destination: 'SIN',
    fareINR: 18400,
    status: 'watching',
    trendPct: -3.2,
    note: '14-day low ₹16,900',
    cabin: 'Economy',
    passengers: 1,
  },
  {
    id: 'watch-bom-jfk',
    origin: 'BOM',
    destination: 'JFK',
    fareINR: 78000,
    status: 'set-alert',
    trendPct: -2.4,
    note: 'Cheapest in 9 days',
    cabin: 'Economy',
    passengers: 1,
  },
];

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
  {
    key: 'priceDrops',
    title: 'Price drop alerts',
    description: 'When a watched fare falls below your target',
  },
  {
    key: 'flightStatus',
    title: 'Flight status & delays',
    description: 'Gate changes, delays and cancellations',
  },
  {
    key: 'liveActivities',
    title: 'Live Activity tracking',
    description: 'En-route countdown on your Lock Screen',
  },
  {
    key: 'weeklyDigest',
    title: 'Weekly forecast digest',
    description: 'A Sunday summary of your saved routes',
  },
];
