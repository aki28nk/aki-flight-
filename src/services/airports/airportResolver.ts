import { AIRPORTS, findNearestAirport, getAirport, haversineKm, type Airport } from '../../data/airports';
import { CITIES, type CityPlace } from '../../data/cities';

export type ResolutionMatch = 'iata' | 'city' | 'airport-name' | 'nearby' | 'remote-geocode';

export interface AirportResolution {
  airport: Airport;
  /** Human-friendly place label shown in the input, e.g. "Chennai, India" */
  placeLabel: string;
  matchedBy: ResolutionMatch;
  /** 0–1 confidence; 1 is an exact IATA / city match */
  confidence: number;
  distanceKm: number;
}

const TOKEN_ALIASES: Record<string, string> = {
  uk: 'united kingdom',
  'u k': 'united kingdom',
  gb: 'united kingdom',
  britain: 'united kingdom',
  england: 'united kingdom',
  usa: 'united states',
  'u s a': 'united states',
  us: 'united states',
  america: 'united states',
  uae: 'united arab emirates',
  'u a e': 'united arab emirates',
  emirates: 'united arab emirates',
  turkey: 'turkiye',
  'czech republic': 'czechia',
  holland: 'netherlands',
  uae2: 'united arab emirates',
};

/** Lowercase, strip accents/punctuation and expand common country abbreviations. */
export function normalizePlaceText(value: string): string {
  let text = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');

  // Expand longer aliases first so "u k" becomes "united kingdom" before "uk".
  for (const [alias, expansion] of Object.entries(TOKEN_ALIASES).sort((a, b) => b[0].length - a[0].length)) {
    if (alias === 'uae2') continue;
    const pattern = new RegExp(`(^|\\s)${alias.replace(/ /g, '\\s+')}(?=\\s|$)`, 'g');
    text = text.replace(pattern, `$1${expansion}`);
  }
  return text.replace(/\s+/g, ' ').trim();
}

function cityKeys(city: CityPlace): { key: string; weight: number }[] {
  const country = normalizePlaceText(city.country);
  const keys: { key: string; weight: number }[] = [];
  const rawNames = [city.name, ...(city.aliases ?? [])];

  for (const rawName of rawNames) {
    const name = normalizePlaceText(rawName);
    if (!name) continue;

    if (rawName === city.name) {
      keys.push({ key: normalizePlaceText(city.label), weight: 1 });
      keys.push({ key: `${name} ${country}`, weight: 1 });
      keys.push({ key: name, weight: 1 });
    } else {
      // Aliases are matched directly; also allow "Bombay, India" / "Bangalore India".
      keys.push({ key: name, weight: 0.99 });
      keys.push({ key: `${name} ${country}`, weight: 0.98 });
    }
  }
  return keys;
}

const CITY_KEYS = CITIES.map((city) => ({ city, keys: cityKeys(city) }));

function scoreCity(query: string, city: CityPlace, keys: { key: string; weight: number }[]): number {
  const nameKey = normalizePlaceText(city.name);
  let best = 0;

  for (const { key, weight } of keys) {
    if (!key) continue;
    if (query === key) {
      best = Math.max(best, weight);
    } else if (query.startsWith(`${key} `) && query.length - key.length <= 24) {
      best = Math.max(best, weight * 0.94);
    } else if (key.startsWith(query) && query.length >= 2 && query.length < key.length) {
      const coverage = query.length / key.length;
      best = Math.max(best, 0.72 + 0.14 * coverage);
    }
  }

  // Word-order tolerant match: "India Chennai" or "UK London".
  const queryTokens = query.split(' ');
  const nameTokens = nameKey.split(' ');
  if (queryTokens.length >= 2 && nameTokens.every((token) => queryTokens.includes(token))) {
    const country = normalizePlaceText(city.country);
    const rest = queryTokens.filter((token) => !nameTokens.includes(token)).join(' ');
    if (!rest || country.split(' ').some((token) => rest.includes(token)) || normalizePlaceText(city.label).includes(rest)) {
      best = Math.max(best, 0.9);
    }
  }

  return best;
}

function cityPrimaryAirport(city: CityPlace): { airport: Airport; distanceKm: number } | undefined {
  if (city.primaryAirport) {
    const airport = getAirport(city.primaryAirport);
    if (airport) {
      return { airport, distanceKm: haversineKm(city.lat, city.lon, airport.lat, airport.lon) };
    }
  }
  return findNearestAirport(city.lat, city.lon);
}

export function labelForAirport(airport: Airport): string {
  const city = CITIES.find(
    (candidate) =>
      (candidate.primaryAirport === airport.iata ||
        (normalizePlaceText(candidate.name) === normalizePlaceText(airport.city) &&
          normalizePlaceText(candidate.country) === normalizePlaceText(airport.country))) &&
      normalizePlaceText(candidate.name) === normalizePlaceText(airport.city),
  );
  return city?.label ?? `${airport.city}, ${airport.country}`;
}

function scoreAirportDirect(query: string, airport: Airport): { score: number; matchedBy: ResolutionMatch } {
  const code = query.toUpperCase().replace(/[^A-Z]/g, '');
  if (code.length === 3 && airport.iata === code) {
    return { score: 1.06, matchedBy: 'iata' };
  }

  const airportName = normalizePlaceText(airport.name);
  const city = normalizePlaceText(airport.city);
  const country = normalizePlaceText(airport.country);
  const haystack = `${airportName} ${city} ${country}`;

  if (airportName === query) return { score: 0.97, matchedBy: 'airport-name' };

  if (query.length >= 3) {
    const tokens = query.split(' ');
    const everyTokenMatches = tokens.every((token) => haystack.includes(token));
    if (everyTokenMatches) {
      const nameContains = airportName.includes(query);
      const startsWithQuery = airportName.startsWith(query) || city.startsWith(query);
      const score = nameContains ? 0.9 : startsWithQuery ? 0.86 : 0.62;
      // A multi-word query that also names a city is handled by the city scorer;
      // airport-name matches here are for names like "Heathrow" or "Changi".
      return { score, matchedBy: 'airport-name' };
    }
  }

  return { score: 0, matchedBy: 'airport-name' };
}

/**
 * Resolve free-form text ("Chennai, India", "LHR", "Heathrow") to ranked airports.
 *
 * Algorithm:
 *  1. Exact IATA code → direct hit.
 *  2. City/place alias match against the bundled places gazetteer → take the city's
 *     primary hub, or the geographically nearest airport when no hub is pinned.
 *  3. Add nearby alternate airports for metro areas (e.g. LHR → LGW, LCY, STN).
 *  4. Airport name / city / country search for queries like "Heathrow" or "Changi".
 */
export function resolveAirports(rawQuery: string, limit = 5): AirportResolution[] {
  const raw = rawQuery.trim();
  if (!raw) return [];
  const query = normalizePlaceText(raw);
  const results = new Map<string, AirportResolution>();

  const add = (resolution: AirportResolution) => {
    const existing = results.get(resolution.airport.iata);
    if (!existing || resolution.confidence > existing.confidence) {
      results.set(resolution.airport.iata, resolution);
    }
  };

  // 1. Exact IATA code
  if (/^[a-zA-Z]{3}$/.test(raw)) {
    const airport = getAirport(raw);
    if (airport) {
      add({ airport, placeLabel: labelForAirport(airport), matchedBy: 'iata', confidence: 1.06, distanceKm: 0 });
    }
  }

  if (!query) return [...results.values()].sort((a, b) => b.confidence - a.confidence).slice(0, limit);

  // 2 & 3. City / place matches
  const cityMatches: { city: CityPlace; score: number }[] = [];
  for (const { city, keys } of CITY_KEYS) {
    const score = scoreCity(query, city, keys);
    if (score > 0) cityMatches.push({ city, score });
  }
  cityMatches.sort((a, b) => b.score - a.score);

  for (const { city, score } of cityMatches) {
    const primary = cityPrimaryAirport(city);
    if (!primary) continue;

    add({
      airport: primary.airport,
      placeLabel: city.label,
      matchedBy: 'city',
      confidence: score,
      distanceKm: Number(primary.distanceKm.toFixed(1)),
    });

    // Nearby metro alternatives, e.g. London: Gatwick, City, Luton, Stansted.
    const nearby = AIRPORTS.map((airport) => ({
      airport,
      distanceKm: haversineKm(city.lat, city.lon, airport.lat, airport.lon),
    }))
      .filter((entry) => entry.airport.iata !== primary.airport.iata && entry.distanceKm <= 140)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 4);

    for (const alt of nearby) {
      // Skip airports that belong to a different metro with its own city entry.
      const belongsToOtherCity = CITIES.some(
        (candidate) =>
          candidate.name !== city.name &&
          normalizePlaceText(candidate.name) === normalizePlaceText(alt.airport.city),
      );
      if (belongsToOtherCity) continue;
      add({
        airport: alt.airport,
        placeLabel: city.label,
        matchedBy: 'nearby',
        confidence: score * 0.9,
        distanceKm: Number(alt.distanceKm.toFixed(1)),
      });
    }
  }

  // 4. Airport names / city names
  if (query.length >= 3) {
    for (const airport of AIRPORTS) {
      const direct = scoreAirportDirect(query, airport);
      if (direct.score > 0) {
        add({
          airport,
          placeLabel: labelForAirport(airport),
          matchedBy: direct.matchedBy,
          confidence: direct.score,
          distanceKm: 0,
        });
      }
    }
  }

  return [...results.values()]
    .sort((a, b) => b.confidence - a.confidence || a.distanceKm - b.distanceKm)
    .slice(0, limit);
}

export function resolveTopAirport(query: string): AirportResolution | null {
  return resolveAirports(query, 1)[0] ?? null;
}

/** Build a resolution for an exact IATA code (used by swap, defaults and remote geocoding). */
export function resolutionForIata(iata: string): AirportResolution | null {
  const airport = getAirport(iata);
  if (!airport) return null;
  const label = labelForAirport(airport);
  return { airport, placeLabel: label, matchedBy: 'iata', confidence: 1, distanceKm: 0 };
}
