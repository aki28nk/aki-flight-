import { haversineKm, requireAirport, type Airport } from './airports';
import { CABIN_MULTIPLIERS, getAirlineInfo, homeCarrierForCountry } from './airlines';
import { hashString, roundTo100 } from '../utils/format';
import { addDays, startOfDay, toISODate } from '../utils/dates';
import type {
  AirlineOffer,
  CabinClass,
  FareRequest,
  FareSnapshot,
  FareSourceMeta,
  ForecastDay,
} from '../services/fares/types';

interface MockOfferSeed {
  airlineCode: string;
  flightNumber: string;
  stops: number;
  via?: string;
  durationMin: number;
  departTime: string;
  arriveTime: string;
  arriveDayOffset?: number;
  aircraft: string;
  priceINR: number;
  onTimePct: number;
  baggage: string;
  co2Kg: number;
}

interface RouteProfile {
  origin: string;
  destination: string;
  usdRate: number;
  currentFareINR: number;
  /** 14 daily economy predictions in INR, starting tomorrow. */
  forecastINR: number[];
  badge: string;
  offers: MockOfferSeed[];
}

const FORECAST_START_OFFSET = 1;

export const ROUTE_PROFILES: Record<string, RouteProfile> = {
  'MAA-LHR': {
    origin: 'MAA',
    destination: 'LHR',
    usdRate: 83.1,
    currentFareINR: 48200,
    forecastINR: [51200, 49800, 52400, 48700, 50300, 47800, 46100, 49300, 42500, 44700, 46900, 48200, 47500, 49600],
    badge: '★ LOWEST IN 30 DAYS - BOOK NOW',
    offers: [
      {
        airlineCode: 'AI',
        flightNumber: 'AI 129',
        stops: 0,
        durationMin: 615,
        departTime: '02:15',
        arriveTime: '07:00',
        aircraft: 'B787-8',
        priceINR: 48200,
        onTimePct: 88,
        baggage: '25 kg',
        co2Kg: 612,
      },
      {
        airlineCode: 'EK',
        flightNumber: 'EK 543',
        stops: 1,
        via: 'DXB',
        durationMin: 880,
        departTime: '04:10',
        arriveTime: '13:20',
        aircraft: 'B777-300ER',
        priceINR: 51400,
        onTimePct: 91,
        baggage: '30 kg',
        co2Kg: 748,
      },
      {
        airlineCode: 'BA',
        flightNumber: 'BA 036',
        stops: 0,
        durationMin: 645,
        departTime: '05:50',
        arriveTime: '11:05',
        aircraft: 'B777-200ER',
        priceINR: 54800,
        onTimePct: 84,
        baggage: '23 kg',
        co2Kg: 641,
      },
    ],
  },
  'MAA-SIN': {
    origin: 'MAA',
    destination: 'SIN',
    usdRate: 83.1,
    currentFareINR: 18400,
    forecastINR: [21200, 20400, 19800, 20900, 19400, 18600, 18100, 18900, 17500, 16900, 17600, 18400, 17900, 19200],
    badge: '★ 14-DAY LOW ₹16,900 - SET AN ALERT',
    offers: [
      {
        airlineCode: '6E',
        flightNumber: '6E 1003',
        stops: 0,
        durationMin: 275,
        departTime: '22:10',
        arriveTime: '05:15',
        arriveDayOffset: 1,
        aircraft: 'A321neo',
        priceINR: 18400,
        onTimePct: 86,
        baggage: '20 kg',
        co2Kg: 214,
      },
      {
        airlineCode: 'SQ',
        flightNumber: 'SQ 403',
        stops: 0,
        durationMin: 265,
        departTime: '23:45',
        arriveTime: '06:40',
        arriveDayOffset: 1,
        aircraft: 'A350-900',
        priceINR: 19800,
        onTimePct: 93,
        baggage: '30 kg',
        co2Kg: 201,
      },
      {
        airlineCode: 'AI',
        flightNumber: 'AI 346',
        stops: 0,
        durationMin: 270,
        departTime: '18:20',
        arriveTime: '01:20',
        arriveDayOffset: 1,
        aircraft: 'A320neo',
        priceINR: 21200,
        onTimePct: 82,
        baggage: '25 kg',
        co2Kg: 225,
      },
    ],
  },
  'BOM-JFK': {
    origin: 'BOM',
    destination: 'JFK',
    usdRate: 83.1,
    currentFareINR: 78000,
    forecastINR: [86500, 84200, 88900, 82100, 79500, 76400, 74200, 77500, 72800, 71500, 74900, 78000, 76100, 80400],
    badge: '★ 14-DAY LOW ₹71,500 - SET AN ALERT',
    offers: [
      {
        airlineCode: 'EK',
        flightNumber: 'EK 507',
        stops: 1,
        via: 'DXB',
        durationMin: 1270,
        departTime: '04:15',
        arriveTime: '14:55',
        aircraft: 'B777-300ER',
        priceINR: 74600,
        onTimePct: 90,
        baggage: '30 kg',
        co2Kg: 1510,
      },
      {
        airlineCode: 'AI',
        flightNumber: 'AI 119',
        stops: 0,
        durationMin: 965,
        departTime: '02:10',
        arriveTime: '07:45',
        aircraft: 'B777-300ER',
        priceINR: 78000,
        onTimePct: 85,
        baggage: '2 × 23 kg',
        co2Kg: 1240,
      },
      {
        airlineCode: 'QR',
        flightNumber: 'QR 557',
        stops: 1,
        via: 'DOH',
        durationMin: 1185,
        departTime: '03:30',
        arriveTime: '12:45',
        aircraft: 'A350-1000',
        priceINR: 81900,
        onTimePct: 89,
        baggage: '30 kg',
        co2Kg: 1420,
      },
    ],
  },
  'BLR-DXB': {
    origin: 'BLR',
    destination: 'DXB',
    usdRate: 83.1,
    currentFareINR: 18900,
    forecastINR: [22400, 21900, 20700, 21200, 19800, 19200, 18600, 19500, 17400, 16400, 17100, 18900, 18100, 20100],
    badge: '★ 14-DAY LOW ₹16,400 - SET AN ALERT',
    offers: [
      {
        airlineCode: '6E',
        flightNumber: '6E 1405',
        stops: 0,
        durationMin: 255,
        departTime: '09:10',
        arriveTime: '11:55',
        aircraft: 'A320neo',
        priceINR: 17200,
        onTimePct: 87,
        baggage: '20 kg',
        co2Kg: 286,
      },
      {
        airlineCode: 'EK',
        flightNumber: 'EK 565',
        stops: 0,
        durationMin: 250,
        departTime: '04:45',
        arriveTime: '07:25',
        aircraft: 'B777-300ER',
        priceINR: 18900,
        onTimePct: 78,
        baggage: '30 kg',
        co2Kg: 318,
      },
      {
        airlineCode: 'AI',
        flightNumber: 'AI 921',
        stops: 0,
        durationMin: 255,
        departTime: '20:30',
        arriveTime: '23:15',
        aircraft: 'A320neo',
        priceINR: 19400,
        onTimePct: 84,
        baggage: '25 kg',
        co2Kg: 291,
      },
    ],
  },
};

const GENERIC_MULTIPLIERS = [1.05, 1.02, 1.08, 1.01, 0.975, 0.95, 1.03, 0.99, 0.91, 0.88, 0.94, 1.0, 0.96, 1.035];

function departureTimeFromSeed(seed: number): string {
  const minutes = (seed % 24) * 60 + ((seed >> 3) % 4) * 15;
  const hh = Math.floor((minutes % 1440) / 60);
  const mm = minutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function arrivalTime(depart: string, durationMin: number, timezoneShiftMin = 0): { arriveTime: string; arriveDayOffset: number } {
  const [hh, mm] = depart.split(':').map(Number);
  const total = hh * 60 + mm + durationMin + timezoneShiftMin;
  const normalized = ((total % 1440) + 1440) % 1440;
  return {
    arriveTime: `${String(Math.floor(normalized / 60)).padStart(2, '0')}:${String(normalized % 60).padStart(2, '0')}`,
    arriveDayOffset: Math.max(0, Math.floor(total / 1440)),
  };
}

function buildGenericProfile(origin: Airport, destination: Airport): RouteProfile {
  const distanceKm = haversineKm(origin.lat, origin.lon, destination.lat, destination.lon);
  const directMin = Math.max(75, Math.round((distanceKm / 805) * 60 + 32));
  const baseFare = roundTo100(Math.max(7900, distanceKm * 5.1 + 6200));

  const homeCarrier = homeCarrierForCountry(origin.countryCode);
  const destinationCarrier = homeCarrierForCountry(destination.countryCode);
  const connector = distanceKm > 1500 ? 'EK' : '6E';
  const codes = [homeCarrier, connector, destinationCarrier === homeCarrier ? 'QR' : destinationCarrier];
  const uniqueCodes = [...new Set(codes)];

  // Fall back to a global mix when the destination country has no mapped home carrier.
  for (const fallback of ['AI', 'EK', 'BA']) {
    if (uniqueCodes.length >= 3) break;
    if (!uniqueCodes.includes(fallback)) uniqueCodes.push(fallback);
  }

  const offers: MockOfferSeed[] = uniqueCodes.slice(0, 3).map((code, index) => {
    const info = getAirlineInfo(code);
    const seed = hashString(`${origin.iata}${destination.iata}${code}`);
    const departTime = departureTimeFromSeed(seed);
    const hasStop = index === 1 && distanceKm > 2200;
    const extraStopMinutes = hasStop ? 150 + (seed % 70) : 0;
    const durationMin = directMin + [0, 32, 18][index] + extraStopMinutes;
    const arrival = arrivalTime(departTime, durationMin, ((seed % 7) - 3) * 45);
    const priceMultiplier = [1, 1.075, 1.14][index];
    const flightNum = 100 + (seed % 880);

    return {
      airlineCode: code,
      flightNumber: `${info.code} ${flightNum}`,
      stops: hasStop ? 1 : 0,
      via: hasStop ? (['DXB', 'DOH', 'IST', 'SIN'][seed % 4]) : undefined,
      durationMin,
      departTime,
      arriveTime: arrival.arriveTime,
      arriveDayOffset: arrival.arriveDayOffset,
      aircraft: ['A320neo', 'B787-9', 'A350-900', 'B777-300ER', 'B737 MAX 8'][(seed + index) % 5],
      priceINR: roundTo100(baseFare * priceMultiplier),
      onTimePct: 78 + (seed % 16),
      baggage: index === 0 ? '25 kg' : '30 kg',
      co2Kg: Math.round(distanceKm * 0.085 + 40),
    };
  });

  return {
    origin: origin.iata,
    destination: destination.iata,
    usdRate: 83.1,
    currentFareINR: baseFare,
    forecastINR: GENERIC_MULTIPLIERS.map((multiplier) => roundTo100(baseFare * multiplier)),
    badge: '★ 14-DAY FORECAST READY - SET AN ALERT',
    offers,
  };
}

export function getRouteProfile(originIata: string, destinationIata: string): RouteProfile {
  const key = `${originIata.toUpperCase()}-${destinationIata.toUpperCase()}`;
  const exact = ROUTE_PROFILES[key];
  if (exact) return exact;
  return buildGenericProfile(requireAirport(originIata), requireAirport(destinationIata));
}

export function getRouteDistanceKm(originIata: string, destinationIata: string): number {
  const origin = requireAirport(originIata);
  const destination = requireAirport(destinationIata);
  return Math.round(haversineKm(origin.lat, origin.lon, destination.lat, destination.lon));
}

export function buildForecastPrices(profile: RouteProfile, cabin: CabinClass, today = new Date()): ForecastDay[] {
  const multiplier = CABIN_MULTIPLIERS[cabin];
  const start = startOfDay(today);
  const days = profile.forecastINR.map((price, index) => ({
    date: toISODate(addDays(start, index + FORECAST_START_OFFSET)),
    price: roundTo100(price * multiplier),
    isCheapest: false,
  }));
  const minPrice = Math.min(...days.map((day) => day.price));
  const cheapest = days.find((day) => day.price === minPrice);
  if (cheapest) cheapest.isCheapest = true;
  return days;
}

function cabinMultiplier(cabin: CabinClass): number {
  return CABIN_MULTIPLIERS[cabin];
}

export function buildOffers(profile: RouteProfile, cabin: CabinClass): AirlineOffer[] {
  const multiplier = cabinMultiplier(cabin);
  const scaled = profile.offers.map((offer, index) => {
    const info = getAirlineInfo(offer.airlineCode);
    return {
      id: `${profile.origin}-${profile.destination}-${offer.flightNumber.replace(/\s+/g, '')}-${cabin}`,
      airlineCode: offer.airlineCode,
      airlineName: info.name,
      logo: info.logo,
      flightNumber: offer.flightNumber,
      origin: profile.origin,
      destination: profile.destination,
      stops: offer.stops,
      via: offer.via,
      durationMin: offer.durationMin,
      departTime: offer.departTime,
      arriveTime: offer.arriveTime,
      arriveDayOffset: offer.arriveDayOffset ?? 0,
      aircraft: offer.aircraft,
      price: roundTo100(offer.priceINR * multiplier),
      currency: 'INR' as const,
      onTimePct: offer.onTimePct,
      baggage: offer.baggage,
      co2Kg: offer.co2Kg,
      tag: undefined as AirlineOffer['tag'],
      order: index,
    };
  });

  const lowest = Math.min(...scaled.map((offer) => offer.price));
  const fastest = Math.min(...scaled.map((offer) => offer.durationMin));

  return scaled
    .map(({ order: _order, ...offer }) => ({
      ...offer,
      tag: offer.price === lowest ? ('CHEAPEST' as const) : offer.durationMin === fastest ? ('FASTEST' as const) : undefined,
    }))
    .sort((a, b) => a.price - b.price);
}

function resolveBadge(profile: RouteProfile, forecast: ForecastDay[], cheapest: ForecastDay): string {
  if (profile.badge.includes('₹')) {
    // Keep the "14-day low" copy in sync with dynamic dates/prices.
    const template = profile.badge.replace(/₹[\d,]+/, `₹${cheapest.price.toLocaleString('en-IN')}`);
    return template;
  }
  const minForecast = Math.min(...forecast.map((d) => d.price));
  const average = forecast.reduce((sum, d) => sum + d.price, 0) / forecast.length;
  if (profile.badge.startsWith('★ LOWEST IN 30 DAYS')) return profile.badge;
  if (cheapest.price < average * 0.9) return `★ 14-DAY LOW ₹${minForecast.toLocaleString('en-IN')} - SET AN ALERT`;
  return `★ LOWEST IN 30 DAYS - BOOK NOW`;
}

export function buildMockFareSnapshot(request: FareRequest, today = new Date()): FareSnapshot {
  const origin = requireAirport(request.origin);
  const destination = requireAirport(request.destination);
  const profile = getRouteProfile(origin.iata, destination.iata);
  const multiplier = cabinMultiplier(request.cabin);

  const currentFare = roundTo100(profile.currentFareINR * multiplier);
  const forecast = buildForecastPrices(profile, request.cabin, today);
  const cheapestDay = forecast.find((day) => day.isCheapest) ?? forecast[0];
  const averageFare = Math.round(forecast.reduce((sum, day) => sum + day.price, 0) / forecast.length);
  const airlines = buildOffers(profile, request.cabin);
  const badge = resolveBadge(profile, forecast, cheapestDay);

  return {
    origin: origin.iata,
    destination: destination.iata,
    originCity: origin.city,
    destinationCity: destination.city,
    cabin: request.cabin,
    passengers: request.passengers,
    departDate: request.departDate,
    returnDate: request.returnDate ?? null,
    tripType: request.tripType,
    currency: 'INR',
    usdRate: profile.usdRate,
    currentFare,
    currentFareUsd: Math.round(currentFare / profile.usdRate),
    badge,
    forecast,
    cheapestDay,
    averageFare,
    airlines,
    distanceKm: getRouteDistanceKm(origin.iata, destination.iata),
    meta: {
      source: 'mock',
      provider: 'Vaanam demo dataset',
      updatedAt: today.toISOString(),
    },
  };
}

export type { FareSourceMeta };
