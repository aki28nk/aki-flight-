# Vaanam : Flight Tracker

**Vaanam** is an iOS-first, installable PWA flight companion with a true AMOLED-black monochrome UI, Nothing OS-inspired dot-matrix accents, and four interactive screens: **Search**, **Prices & Forecast**, **Live Radar Map**, and **Alerts & Live Status**.

Built with React + TypeScript + Vite and shipped as a single-file production build (`dist/index.html`) for easy preview and static hosting.

## Screens

- **Home & Search** — brand header, monochrome world hero route arc, Round Trip / One Way pill, FROM/TO airport fields with city/place auto-resolve (IATA, airport name, "Auto-resolved"), swap, date/passenger/class pickers, and a `SEARCH FLIGHTS` CTA.
- **Prices & Forecast** — route fare summary (`₹48,200 ($580)`), "Lowest in 30 days" badge, 14-day dot-matrix bar forecast with dotted trendline and selectable day detail, airline offers (Air India / Emirates / British Airways), fare detail sheet, and "Watch this route".
- **Live Radar Map** — flat 2D dark Mercator world (offline vector, no map SDK/tiles), live aircraft icons rotated by heading, selected-flight dashed great-circle route, search, `+ / −` zoom, map-style layers (Standard / Minimal / Terrain), and a floating flight telemetry card.
- **Alerts & Live Status** — active Live Activity card with a real-time countdown/progress, price-drop/delay alerts (dismiss / mark read), watched routes with status toggle, and local notification settings.

## Design

- True AMOLED background `#000000`; matte cards `#0F0F10 / #141416`; `1px` hairline borders.
- **No full-page frosted glass.** Blur is used only on the floating bottom navigation pill (`backdrop-filter` on `.bottom-nav`). Sheets, dropdowns, cards, and overlays are opaque matte surfaces.
- Typography: Inter / Inter Tight (UI) + Doto (dot-matrix accents for prices, IATA codes, forecast).
- High-contrast white/silver primary actions with black text.
- Floating bottom nav: **Search**, **Prices**, **Live Map**, **Alerts** (with unread badge).

## Tech

- React 19, TypeScript, Vite 8
- Framer Motion (spring transitions / sheets)
- `vite-plugin-singlefile` for a fully inlined production `dist/index.html`
- Local fonts via `@fontsource-variable` (latin + latin-ext, includes `₹`)
- Offline radar geography prebuilt from `world-atlas` + `d3-geo` + `topojson-client`

## Project structure

```text
src/
  components/        UI building blocks (nav, sheets, route line, forecast chart, radar world...)
  screens/           Search, Prices, Map, Alerts
  data/              mock fares/flights/alerts, airports, cities, airline logos
  services/          modular API wrappers (mock by default; live-ready)
    airports/        airportResolver (local + live lookup hook)
    geocoding/       geocodingService
    fares/           fareService + provider adapters (Duffel/Skyscanner/Travelpayouts)
    flights/         liveFlightsService + provider adapters (AeroDataBox/FlightAware/Aviationstack)
  state/             AppContext (app state, actions, local persistence)
  utils/             dates, format, geo, radar math
  styles/            tokenized CSS (shell/controls/search/prices/map/alerts/sheets)
scripts/
  build-radar-geo.mjs   prebuild flat world vector -> src/data/radarGeo.generated.json
  generate_icons.py     generates PWA PNG icons
public/
  manifest.webmanifest  PWA manifest
  sw.js                 service worker (static shell + stale-while-revalidate assets)
  icons/                app icons
```

## Data & live API configuration

The app runs **fully on realistic mock data by default** (no keys required).

Live providers are wired behind service wrappers and selected by env vars. Copy `.env.example` to `.env` and fill in the values you use. **Never expose real API keys in client-side production code** — proxy live fare/flight requests through your own backend.

```bash
cp .env.example .env
```

Supported env vars (see `.env.example`):

- `VITE_FLIGHT_STATUS_PROVIDER` = `mock` | `aerodatabox` | `flightaware` | `aviationstack`
- `VITE_AERODATABOX_API_KEY` / `VITE_AERODATABOX_API_HOST`
- `VITE_FLIGHTAWARE_API_KEY`
- `VITE_AVIATIONSTACK_API_KEY`
- `VITE_FARES_PROVIDER` = `mock` | `skyscanner` | `duffel` | `travelpayouts`
- `VITE_SKYSCANNER_API_KEY` / `VITE_DUFFEL_API_KEY` / `VITE_TRAVELPAYOUTS_TOKEN` / `VITE_TRAVELPAYOUTS_MARKER`
- `VITE_AIRPORTS_PROVIDER` = `local` | `live`
- `VITE_GEOCODING_PROVIDER` = `local` | `nominatim` | `mapbox` | `google`
- `VITE_MAPBOX_ACCESS_TOKEN` / `VITE_GOOGLE_MAPS_API_KEY`

## Run locally

```bash
pnpm install
pnpm dev
```

## Test / build

```bash
pnpm test          # vitest (unit + smoke)
pnpm exec tsc --noEmit
pnpm build         # produces dist/index.html (single-file) + PWA assets
pnpm preview
```

## PWA / iOS install

- The manifest, icons, and service worker are included.
- For iOS "Add to Home Screen": serve the `dist/` folder over HTTPS (or localhost), open in Safari, then Share → **Add to Home Screen**.
- The service worker registers only in production, on secure contexts, top-level windows (not localhost).

## Notes

- Fares/forecasts shown in the demo are illustrative (not bookable).
- Live radar motion is simulated from deterministic flight seeds in real time; plug a real status provider via `VITE_FLIGHT_STATUS_PROVIDER` for live telemetry.
- The radar map is a bundled offline vector map (no external tile SDK required).
- For native store packaging, wrap the `dist/` build with Capacitor (or a native shell) and move live API calls behind a server-side proxy.

## Firebase + Supabase

The app includes optional Firebase and Supabase integrations (no-op when env vars are not set):

- **Supabase** (`src/services/supabase/`): client + best-effort state sync (`vaanam_user_state` table) for search/watch/alerts/settings when a user is signed in.
- **Firebase** (`src/services/firebase/`): Firebase app init + Analytics (when supported/configured).

Configure via `.env` (see `.env.example`):

- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`

Suggested Supabase table:

```sql
create table public.vaanam_user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.vaanam_user_state enable row level security;
create policy "own state" on public.vaanam_user_state
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
```

## Android APK (Capacitor)

This repo includes a Capacitor Android project (`android/`) and a GitHub Actions workflow to build a debug APK.

Local (requires Android Studio / Android SDK + JDK):

```bash
pnpm install
pnpm build
pnpm exec capacitor sync android
cd android && ./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

Or trigger the **Build Android APK** workflow in GitHub Actions (`.github/workflows/android-apk.yml`) and download the `vaanam-debug-apk` artifact.
