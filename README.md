# Vaanam : Flight Tracker

**Vaanam** is an iOS-first, installable PWA + Capacitor Android flight companion with a true AMOLED-black monochrome UI, Nothing OS-inspired accents, and five core areas: **Search**, **Prices & Forecast**, **Live Map**, **Alerts & Live Status**, and **Settings**.

Built with React + TypeScript + Vite and shipped as a single-file production build (`dist/index.html`) for easy preview and static hosting.

## What’s included

- **Intro + splash** — first-run intro and animated splash/flight launch motion.
- **Home & Search** — Round Trip / One Way, stops filter (any/nonstop/1 stop), FROM/TO airport fields with auto-resolve, date/passenger/class pickers, and animated search launch.
- **Prices & Forecast** — fare summary, 14-day forecast, filter/sort (price/duration/departure/stops), best/current fare view, watch-route alerts, and currency-converted display.
- **Live Radar Map** — real map using free/open-source **OpenStreetMap** tiles (Leaflet) plus live flight states from **OpenSky Network** (no API key). Tap/click a plane to track it; flight card shows live details.
- **Alerts & Live Status** — watched routes and alert center (price/status) with live-tracked flight panel.
- **Settings (full screen)** — currency conversion, mini expenses tracker, notification toggles, app info, reset, and in-app APK update check.
- **Android native (Capacitor)** — home-screen widget, live tracking notification, and GitHub Releases update check/open.

## Design

- True AMOLED background `#000000`; matte cards and `1px` hairlines.
- Blur used only for the floating bottom navigation pill (no full-page frosted glass).
- Typography: Inter / Inter Tight + Doto accents.

## Tech

- React 19, TypeScript, Vite 8
- Framer Motion
- Leaflet + OpenStreetMap (free/open-source map)
- OpenSky Network public states (live flight feed, free)
- Capacitor 6 Android project
- Firebase (optional analytics/init) + Supabase (optional state sync hooks)
- `vite-plugin-singlefile` for inlined production `dist/index.html`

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

## Data & live sources

- **Live flights/map**: OpenSky Network public state vectors + OpenStreetMap tiles (free/open-source). No API key required for the default live map.
- **Fares**: live fare provider hooks remain supported (Amadeus-compatible proxy, Travelpayouts/Aviasales, etc.). If no live fare provider is configured, the app shows fare estimates (clearly labeled) instead of fake demo bookings.
- **No seeded demo alerts/watches**: alerts and watched routes are created by user actions.

Copy `.env.example` to `.env` for optional providers/integrations. **Never expose real API keys in client-side production code** — proxy private APIs through your own backend.

```bash
cp .env.example .env
```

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
