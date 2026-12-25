import { findNearestAirport } from '../../data/airports';
import { appConfig, providerUrl } from '../config';
import { asArray, asNumber, asRecord, asString, fetchJson } from '../http';
import { normalizePlaceText, resolveAirports, type AirportResolution } from '../airports/airportResolver';

export interface PlaceSearchResult {
  results: AirportResolution[];
  source: 'local' | 'mapbox' | 'google';
}

interface RemotePlace {
  label: string;
  lat: number;
  lon: number;
}

async function geocodeWithMapbox(query: string, token: string): Promise<RemotePlace | null> {
  const endpoint = providerUrl(
    'mapbox',
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?access_token=${encodeURIComponent(token)}&types=place,locality,region,country&limit=1`,
  );
  const data = await fetchJson<Record<string, unknown>>(endpoint);
  const first = asRecord(asArray(data.features)[0]);
  const center = asArray<number>(first.center);
  if (center.length < 2) return null;
  return { label: asString(first.place_name, query), lat: asNumber(center[1]), lon: asNumber(center[0]) };
}

async function geocodeWithGoogle(query: string, apiKey: string): Promise<RemotePlace | null> {
  const endpoint = providerUrl(
    'google-geocode',
    `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query)}&key=${encodeURIComponent(apiKey)}`,
  );
  const data = await fetchJson<Record<string, unknown>>(endpoint);
  const first = asRecord(asArray(data.results)[0]);
  const location = asRecord(asRecord(first.geometry).location);
  if (location.lat === undefined) return null;
  return {
    label: asString(first.formatted_address, query),
    lat: asNumber(location.lat),
    lon: asNumber(location.lng),
  };
}

/**
 * Resolve a typed place to its nearest airport.
 * Local gazetteer first (instant, offline); when live mode is on and the local
 * lookup finds nothing, fall back to Mapbox / Google geocoding + haversine nearest.
 */
export async function resolveAirportQueryAsync(query: string): Promise<PlaceSearchResult> {
  const local = resolveAirports(query, 5);
  if (local.length > 0 && local[0].confidence >= 0.6) {
    return { results: local, source: 'local' };
  }

  if (appConfig.dataMode === 'live' && normalizePlaceText(query).length >= 3) {
    try {
      let place: RemotePlace | null = null;
      let source: 'mapbox' | 'google' = 'mapbox';
      if (appConfig.geocoding.provider === 'mapbox' && appConfig.geocoding.mapboxToken) {
        place = await geocodeWithMapbox(query, appConfig.geocoding.mapboxToken);
        source = 'mapbox';
      } else if (appConfig.geocoding.provider === 'google' && appConfig.geocoding.googleMapsApiKey) {
        place = await geocodeWithGoogle(query, appConfig.geocoding.googleMapsApiKey);
        source = 'google';
      }

      if (place) {
        const nearest = findNearestAirport(place.lat, place.lon, 600);
        if (nearest) {
          return {
            source,
            results: [
              {
                airport: nearest.airport,
                placeLabel: place.label,
                matchedBy: 'remote-geocode',
                confidence: 0.86,
                distanceKm: Number(nearest.distanceKm.toFixed(1)),
              },
            ],
          };
        }
      }
    } catch {
      // Remote geocoding is an enhancement; local results (or empty state) remain usable.
    }
  }

  return { results: local, source: 'local' };
}
