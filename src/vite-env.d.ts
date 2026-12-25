/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DATA_MODE?: string;
  readonly VITE_API_PROXY_URL?: string;
  readonly VITE_FLIGHT_PROVIDER?: string;
  readonly VITE_AERODATABOX_API_KEY?: string;
  readonly VITE_AERODATABOX_API_HOST?: string;
  readonly VITE_FLIGHTAWARE_API_KEY?: string;
  readonly VITE_AVIATIONSTACK_API_KEY?: string;
  readonly VITE_FARE_PROVIDER?: string;
  readonly VITE_SKYSCANNER_API_KEY?: string;
  readonly VITE_SKYSCANNER_API_HOST?: string;
  readonly VITE_DUFFEL_ACCESS_TOKEN?: string;
  readonly VITE_TRAVELPAYOUTS_TOKEN?: string;
  readonly VITE_GEOCODING_PROVIDER?: string;
  readonly VITE_MAPBOX_TOKEN?: string;
  readonly VITE_GOOGLE_MAPS_API_KEY?: string;
  readonly VITE_MAP_PROVIDER?: string;
  readonly VITE_MAP_STYLE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
