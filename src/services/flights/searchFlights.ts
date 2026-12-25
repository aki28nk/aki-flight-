import { getAirport } from '../../data/airports';
import type { LiveFlight } from './types';

/** Lowercased searchable text for a flight: number, callsign, airline, airports and cities. */
export function flightHaystack(flight: LiveFlight): string {
  const origin = getAirport(flight.origin);
  const destination = getAirport(flight.destination);
  return [
    flight.flightNumber,
    flight.id,
    flight.callsign,
    flight.airlineName,
    flight.airlineCode,
    flight.origin,
    flight.destination,
    origin?.city,
    origin?.name,
    origin?.country,
    destination?.city,
    destination?.name,
    destination?.country,
    flight.aircraft,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

/**
 * Rank live flights against a free-form query such as "AI 129", "emirates",
 * "london" or "MAA". Exact flight numbers win, then prefix matches, then
 * airline / airport text matches.
 */
export function searchFlights(flights: LiveFlight[], rawQuery: string, limit = 6): LiveFlight[] {
  const query = rawQuery.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!query) return [];
  const compactQuery = query.replace(/\s+/g, '');

  const scored: { flight: LiveFlight; score: number }[] = [];

  for (const flight of flights) {
    const number = flight.flightNumber.toLowerCase();
    const compactNumber = flight.id.toLowerCase();
    const callsign = flight.callsign.toLowerCase();
    const airline = flight.airlineName.toLowerCase();
    const airports = `${flight.origin} ${flight.destination}`.toLowerCase();
    const haystack = flightHaystack(flight);

    let score = 0;
    if (compactNumber === compactQuery || number === query) score = 120;
    else if (number.startsWith(query) || compactNumber.startsWith(compactQuery)) score = 95;
    else if (callsign.startsWith(compactQuery)) score = 80;
    else if (airports === query || flight.origin.toLowerCase() === query || flight.destination.toLowerCase() === query) score = 85;
    else if (airline.startsWith(query) || airline.includes(query)) score = 70;
    else if (haystack.includes(query)) score = 55;

    if (score === 0) {
      // Token match: every word typed must appear somewhere (e.g. "air india london").
      const tokens = query.split(' ').filter(Boolean);
      if (tokens.length > 1 && tokens.every((token) => haystack.includes(token))) score = 45;
    }

    if (score === 0 && compactQuery.length >= 2) {
      // Partial flight number in any position, e.g. "129" → AI 129.
      const digits = compactQuery.replace(/[^a-z0-9]/g, '');
      if (digits.length >= 2 && compactNumber.includes(digits)) score = 40;
    }

    if (score > 0) scored.push({ flight, score });
  }

  return scored
    .sort((a, b) => b.score - a.score || a.flight.flightNumber.localeCompare(b.flight.flightNumber))
    .slice(0, limit)
    .map((entry) => entry.flight);
}

/** A handful of notable flights shown before the user types anything. */
export function featuredFlights(flights: LiveFlight[], ids: string[] = ['AI129', 'EK565', 'BA036', 'EK543']): LiveFlight[] {
  const wanted = ids.map((id) => id.toUpperCase());
  return wanted
    .map((id) => flights.find((flight) => flight.id === id))
    .filter((flight): flight is LiveFlight => Boolean(flight));
}
