export type FlightProviderId = 'mock' | 'aerodatabox' | 'flightaware' | 'aviationstack';
export type FareProviderId = 'mock' | 'skyscanner' | 'duffel' | 'travelpayouts';
export type GeocodingProviderId = 'local' | 'mapbox' | 'google';

const env = import.meta.env;

function pick<T extends string>(value: string | undefined, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

export const appConfig = {
  dataMode: pick(env.VITE_DATA_MODE, ['mock', 'live'] as const, 'mock'),
  apiProxyUrl: (env.VITE_API_PROXY_URL ?? '').replace(/\/$/, ''),
  flights: {
    provider: pick(env.VITE_FLIGHT_PROVIDER, ['mock', 'aerodatabox', 'flightaware', 'aviationstack'] as const, 'mock'),
    aerodatabox: {
      apiKey: env.VITE_AERODATABOX_API_KEY ?? '',
      apiHost: env.VITE_AERODATABOX_API_HOST ?? 'aerodatabox.p.rapidapi.com',
    },
    flightaware: {
      apiKey: env.VITE_FLIGHTAWARE_API_KEY ?? '',
    },
    aviationstack: {
      apiKey: env.VITE_AVIATIONSTACK_API_KEY ?? '',
    },
  },
  fares: {
    provider: pick(env.VITE_FARE_PROVIDER, ['mock', 'skyscanner', 'duffel', 'travelpayouts'] as const, 'mock'),
    skyscanner: {
      apiKey: env.VITE_SKYSCANNER_API_KEY ?? '',
      apiHost: env.VITE_SKYSCANNER_API_HOST ?? 'sky-scrapper.p.rapidapi.com',
    },
    duffel: {
      accessToken: env.VITE_DUFFEL_ACCESS_TOKEN ?? '',
    },
    travelpayouts: {
      token: env.VITE_TRAVELPAYOUTS_TOKEN ?? '',
    },
  },
  geocoding: {
    provider: pick(env.VITE_GEOCODING_PROVIDER, ['local', 'mapbox', 'google'] as const, 'local'),
    mapboxToken: env.VITE_MAPBOX_TOKEN ?? '',
    googleMapsApiKey: env.VITE_GOOGLE_MAPS_API_KEY ?? '',
  },
  maps: {
    provider: pick(
      env.VITE_MAP_PROVIDER,
      ['vaanam-vector', 'mapbox', 'google', 'mapkit'] as const,
      'vaanam-vector',
    ),
    styleUrl: env.VITE_MAP_STYLE_URL ?? '',
  },
} as const;

/** True when live flight data is requested and the selected provider has credentials. */
export function isLiveFlightsEnabled(): boolean {
  if (appConfig.dataMode !== 'live') return false;
  const { flights } = appConfig;
  switch (flights.provider) {
    case 'aerodatabox':
      return Boolean(flights.aerodatabox.apiKey);
    case 'flightaware':
      return Boolean(flights.flightaware.apiKey);
    case 'aviationstack':
      return Boolean(flights.aviationstack.apiKey);
    default:
      return false;
  }
}

/** True when live fare data is requested and the selected provider has credentials. */
export function isLiveFaresEnabled(): boolean {
  if (appConfig.dataMode !== 'live') return false;
  const { fares } = appConfig;
  switch (fares.provider) {
    case 'skyscanner':
      return Boolean(fares.skyscanner.apiKey);
    case 'duffel':
      return Boolean(fares.duffel.accessToken);
    case 'travelpayouts':
      return Boolean(fares.travelpayouts.token);
    default:
      return false;
  }
}

/**
 * Builds the URL for a provider request. When VITE_API_PROXY_URL is set the
 * request is routed through `${proxy}/${provider}${path}` so secrets stay server-side.
 */
export function providerUrl(provider: string, directUrl: string): string {
  if (!appConfig.apiProxyUrl) return directUrl;
  const url = new URL(directUrl);
  return `${appConfig.apiProxyUrl}/${provider}${url.pathname}${url.search}`;
}

export const dataSourceSummary = {
  flights: appConfig.flights.provider,
  fares: appConfig.fares.provider,
  geocoding: appConfig.geocoding.provider,
  maps: appConfig.maps.provider,
} as const;
