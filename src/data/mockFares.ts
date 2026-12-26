import { getAirport } from './airports';
import { getAirlineInfo, homeCarrierForCountry, CABIN_MULTIPLIERS } from './airlines';
import { hashString, roundTo100 } from '../utils/format';
import { addDays, startOfDay, toISODate } from '../utils/dates';
import type { AirlineOffer, FareRequest, FareSnapshot, ForecastDay } from '../services/fares/types';

function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(x)));
}

function estimateDurationMin(km: number, stops: number) {
  return Math.round(km / 13.2 + 45 + stops * 75);
}

function makeForecast(base: number, seed: number): ForecastDay[] {
  const start = startOfDay(new Date());
  const days: ForecastDay[] = [];
  for (let i = 0; i < 14; i++) {
    const date = toISODate(addDays(start, i + 1));
    const wiggle = ((hashString(`${seed}-${i}`) % 17) - 8) / 100;
    const weekend = [5, 6].includes(addDays(start, i + 1).getDay()) ? 0.06 : 0;
    const price = roundTo100(base * (1 + wiggle + weekend));
    days.push({ date, price, isCheapest: false });
  }
  const min = Math.min(...days.map((d) => d.price));
  const target = days.find((d) => d.price === min);
  if (target) target.isCheapest = true;
  return days;
}

function buildOffers(req: FareRequest, base: number): AirlineOffer[] {
  const origin = getAirport(req.origin);
  const dest = getAirport(req.destination);
  const km = origin && dest ? distanceKm(origin, dest) : 2500;
  const carriers = Array.from(new Set([
    homeCarrierForCountry(origin?.countryCode ?? ''),
    homeCarrierForCountry(dest?.countryCode ?? ''),
    'EK', 'QR', 'SQ', 'AI', '6E'
  ])).slice(0, 4);

  const templates = [
    { stops: 0, delta: 0.0, dep: '09:10', arrOff: 0 },
    { stops: 1, delta: -0.08, dep: '14:35', arrOff: 90 },
    { stops: 0, delta: 0.12, dep: '21:20', arrOff: 20 },
    { stops: 2, delta: -0.16, dep: '06:45', arrOff: 160 },
  ];

  return templates.slice(0, 3 + (req.stops === 'any' ? 1 : 0)).map((t, idx) => {
    const code = carriers[idx % carriers.length];
    const info = getAirlineInfo(code);
    const stops = req.stops === 'nonstop' ? 0 : req.stops === '1stop' ? Math.min(1, t.stops) : t.stops;
    const durationMin = estimateDurationMin(km, stops);
    const [hh, mm] = t.dep.split(':').map(Number);
    const total = hh * 60 + mm + durationMin;
    const arrH = Math.floor((total % 1440) / 60);
    const arrM = total % 60;
    const arriveDayOffset = Math.floor(total / 1440);
    const price = roundTo100(base * (1 + t.delta + stops * 0.03));
    const offer: AirlineOffer = {
      id: `${req.origin}-${req.destination}-${code}-${idx}`,
      airlineCode: info.code,
      airlineName: info.name,
      logo: info.logo,
      flightNumber: `${info.code} ${100 + ((hashString(req.origin + req.destination + code) % 800))}`,
      origin: req.origin,
      destination: req.destination,
      stops,
      via: stops > 0 ? (info.code === 'EK' ? 'DXB' : info.code === 'QR' ? 'DOH' : info.code === 'SQ' ? 'SIN' : 'DEL') : undefined,
      durationMin,
      departTime: t.dep,
      arriveTime: `${String(arrH).padStart(2, '0')}:${String(arrM).padStart(2, '0')}`,
      arriveDayOffset,
      aircraft: stops === 0 ? 'A320neo / B737' : 'A350 / B787',
      price,
      currency: 'INR',
      onTimePct: 78 + (hashString(info.code) % 15),
      baggage: req.cabin === 'Economy' ? '15 kg' : '30 kg',
      co2Kg: Math.max(80, Math.round(km * 0.12)),
    };
    return offer;
  }).sort((a,b)=>a.price-b.price).map((o, i): AirlineOffer => ({ ...o, tag: i === 0 ? 'CHEAPEST' : (o.stops === 0 ? 'FASTEST' : undefined) }));
}

export function getRouteProfile(origin: string, destination: string) {
  const o = getAirport(origin);
  const d = getAirport(destination);
  const km = o && d ? distanceKm(o, d) : 2500;
  const base = roundTo100(2200 + km * 5.2);
  return { origin, destination, currentFareINR: base, distanceKm: km };
}

export function buildMockFareSnapshot(request: FareRequest): FareSnapshot {
  const origin = getAirport(request.origin);
  const dest = getAirport(request.destination);
  const km = origin && dest ? distanceKm(origin, dest) : 2500;
  const cabinMult = CABIN_MULTIPLIERS[request.cabin] ?? 1;
  const tripMult = request.tripType === 'round' ? 1.85 : 1;
  const pax = Math.max(1, request.passengers);
  const base = roundTo100((2200 + km * 5.2) * cabinMult * tripMult);
  const forecast = makeForecast(base, hashString(`${request.origin}-${request.destination}-${request.cabin}-${request.tripType}`));
  const cheapestDay = forecast.find((d) => d.isCheapest) ?? forecast[0];
  const averageFare = Math.round(forecast.reduce((s, d) => s + d.price, 0) / forecast.length);
  const airlines = buildOffers(request, base).filter((o) => {
    if (request.stops === 'nonstop') return o.stops === 0;
    if (request.stops === '1stop') return o.stops <= 1;
    return true;
  });

  const minPrice = Math.min(...forecast.map((d) => d.price));
  const badge = `★ LOWEST IN 14 DAYS ₹${minPrice.toLocaleString('en-IN')} · SET AN ALERT`;

  return {
    origin: request.origin,
    destination: request.destination,
    originCity: origin?.city ?? request.origin,
    destinationCity: dest?.city ?? request.destination,
    departDate: request.departDate,
    returnDate: request.returnDate ?? null,
    tripType: request.tripType,
    cabin: request.cabin,
    passengers: pax,
    distanceKm: km,
    currentFare: base,
    currentFareUsd: Math.round(base / 83.1),
    usdRate: 83.1,
    currency: 'INR',
    badge,
    forecast,
    cheapestDay,
    averageFare,
    airlines: (airlines.length ? airlines : buildOffers(request, base)),
    meta: { source: 'mock', provider: 'Vaanam estimate (no live fare provider configured)', updatedAt: new Date().toISOString() },
  };
}
