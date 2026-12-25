import { AIRLINES, getAirlineInfo } from './airlines';
import type { FlightStatus, LiveFlight } from '../services/flights/types';

interface FlightSeed {
  airlineCode: string;
  flightNumber: string;
  callsign: string;
  origin: string;
  destination: string;
  aircraft: string;
  altitudeFt: number;
  speedKts: number;
  progress: number;
  durationMin: number;
  status?: FlightStatus;
  delayMin?: number;
  terminal: string;
  gate: string;
  departTime: string;
  arriveTime: string;
}

const SEEDS: FlightSeed[] = [
  // ── Flagship / default selection ───────────────────────────────────────────
  { airlineCode: 'AI', flightNumber: 'AI 129', callsign: 'AIC129', origin: 'MAA', destination: 'LHR', aircraft: 'B787-8', altitudeFt: 36000, speedKts: 495, progress: 0.444, durationMin: 615, status: 'enroute', terminal: 'Terminal 4', gate: 'Gate 14', departTime: '02:15', arriveTime: '07:00' },
  { airlineCode: 'EK', flightNumber: 'EK 565', callsign: 'UAE565', origin: 'BLR', destination: 'DXB', aircraft: 'B777-300ER', altitudeFt: 34000, speedKts: 482, progress: 0.58, durationMin: 250, status: 'delayed', delayMin: 20, terminal: 'Terminal 3', gate: 'Gate 8', departTime: '04:45', arriveTime: '07:25' },

  // ── India ─────────────────────────────────────────────────────────────────
  { airlineCode: 'BA', flightNumber: 'BA 036', callsign: 'BAW36', origin: 'MAA', destination: 'LHR', aircraft: 'B777-200ER', altitudeFt: 38000, speedKts: 501, progress: 0.3, durationMin: 645, status: 'enroute', terminal: 'Terminal 5', gate: 'Gate 22', departTime: '05:50', arriveTime: '11:05' },
  { airlineCode: 'SQ', flightNumber: 'SQ 403', callsign: 'SIA403', origin: 'MAA', destination: 'SIN', aircraft: 'A350-900', altitudeFt: 39000, speedKts: 512, progress: 0.62, durationMin: 265, status: 'enroute', terminal: 'Terminal 3', gate: 'Gate 5', departTime: '23:45', arriveTime: '06:40' },
  { airlineCode: 'AI', flightNumber: 'AI 346', callsign: 'AIC346', origin: 'MAA', destination: 'SIN', aircraft: 'A320neo', altitudeFt: 35000, speedKts: 470, progress: 0.22, durationMin: 270, status: 'enroute', terminal: 'Terminal 4', gate: 'Gate 7', departTime: '18:20', arriveTime: '01:20' },
  { airlineCode: 'EK', flightNumber: 'EK 543', callsign: 'UAE543', origin: 'MAA', destination: 'LHR', aircraft: 'B777-300ER', altitudeFt: 37000, speedKts: 498, progress: 0.52, durationMin: 880, status: 'enroute', terminal: 'Terminal 3', gate: 'Gate 11', departTime: '04:10', arriveTime: '13:20' },
  { airlineCode: '6E', flightNumber: '6E 1003', callsign: 'IGO1003', origin: 'MAA', destination: 'SIN', aircraft: 'A321neo', altitudeFt: 36000, speedKts: 481, progress: 0.37, durationMin: 275, status: 'enroute', terminal: 'Terminal 1', gate: 'Gate 3', departTime: '22:10', arriveTime: '05:15' },
  { airlineCode: 'AI', flightNumber: 'AI 119', callsign: 'AIC119', origin: 'BOM', destination: 'JFK', aircraft: 'B777-300ER', altitudeFt: 38000, speedKts: 510, progress: 0.51, durationMin: 965, status: 'enroute', terminal: 'Terminal 2', gate: 'Gate 9', departTime: '02:10', arriveTime: '07:45' },
  { airlineCode: 'EK', flightNumber: 'EK 507', callsign: 'UAE507', origin: 'BOM', destination: 'JFK', aircraft: 'B777-300ER', altitudeFt: 36000, speedKts: 492, progress: 0.34, durationMin: 1270, status: 'enroute', terminal: 'Terminal 3', gate: 'Gate 18', departTime: '04:15', arriveTime: '14:55' },
  { airlineCode: 'EK', flightNumber: 'EK 501', callsign: 'UAE501', origin: 'BOM', destination: 'DXB', aircraft: 'B777-300ER', altitudeFt: 33000, speedKts: 476, progress: 0.68, durationMin: 185, status: 'enroute', terminal: 'Terminal 3', gate: 'Gate 6', departTime: '21:15', arriveTime: '23:00' },
  { airlineCode: '6E', flightNumber: '6E 1405', callsign: 'IGO1405', origin: 'BLR', destination: 'DXB', aircraft: 'A320neo', altitudeFt: 35000, speedKts: 465, progress: 0.42, durationMin: 255, status: 'enroute', terminal: 'Terminal 2', gate: 'Gate 12', departTime: '09:10', arriveTime: '11:55' },
  { airlineCode: 'AI', flightNumber: 'AI 921', callsign: 'AIC921', origin: 'BLR', destination: 'DXB', aircraft: 'A320neo', altitudeFt: 37000, speedKts: 472, progress: 0.73, durationMin: 255, status: 'enroute', terminal: 'Terminal 2', gate: 'Gate 5', departTime: '20:30', arriveTime: '23:15' },
  { airlineCode: '6E', flightNumber: '6E 201', callsign: 'IGO201', origin: 'DEL', destination: 'BOM', aircraft: 'A320neo', altitudeFt: 34000, speedKts: 458, progress: 0.36, durationMin: 130, status: 'enroute', terminal: 'Terminal 2', gate: 'Gate 4', departTime: '10:05', arriveTime: '12:15' },
  { airlineCode: 'AI', flightNumber: 'AI 805', callsign: 'AIC805', origin: 'DEL', destination: 'BLR', aircraft: 'A320neo', altitudeFt: 36000, speedKts: 462, progress: 0.61, durationMin: 165, status: 'enroute', terminal: 'Terminal 3', gate: 'Gate 16', departTime: '14:30', arriveTime: '17:15' },
  { airlineCode: 'EK', flightNumber: 'EK 511', callsign: 'UAE511', origin: 'DEL', destination: 'DXB', aircraft: 'B777-300ER', altitudeFt: 38000, speedKts: 490, progress: 0.48, durationMin: 220, status: 'enroute', terminal: 'Terminal 3', gate: 'Gate 21', departTime: '15:00', arriveTime: '17:40' },
  { airlineCode: 'QR', flightNumber: 'QR 571', callsign: 'QTR571', origin: 'DEL', destination: 'DOH', aircraft: 'A350-1000', altitudeFt: 39000, speedKts: 505, progress: 0.27, durationMin: 260, status: 'enroute', terminal: 'Terminal 3', gate: 'Gate 9', departTime: '03:15', arriveTime: '05:35' },
  { airlineCode: 'SQ', flightNumber: 'SQ 401', callsign: 'SIA401', origin: 'DEL', destination: 'SIN', aircraft: 'A350-900', altitudeFt: 37000, speedKts: 500, progress: 0.56, durationMin: 345, status: 'enroute', terminal: 'Terminal 3', gate: 'Gate 14', departTime: '22:40', arriveTime: '07:25' },
  { airlineCode: 'AI', flightNumber: 'AI 101', callsign: 'AIC101', origin: 'DEL', destination: 'JFK', aircraft: 'B777-300ER', altitudeFt: 38000, speedKts: 515, progress: 0.63, durationMin: 900, status: 'enroute', terminal: 'Terminal 3', gate: 'Gate 12', departTime: '01:45', arriveTime: '07:45' },

  // ── Europe & transatlantic ────────────────────────────────────────────────
  { airlineCode: 'BA', flightNumber: 'BA 117', callsign: 'BAW117', origin: 'LHR', destination: 'JFK', aircraft: 'B777-300ER', altitudeFt: 37000, speedKts: 505, progress: 0.41, durationMin: 485, status: 'enroute', terminal: 'Terminal 5', gate: 'Gate 24', departTime: '08:20', arriveTime: '11:25' },
  { airlineCode: 'AI', flightNumber: 'AI 162', callsign: 'AIC162', origin: 'LHR', destination: 'DEL', aircraft: 'B787-9', altitudeFt: 39000, speedKts: 508, progress: 0.58, durationMin: 540, status: 'enroute', terminal: 'Terminal 2', gate: 'Gate 6', departTime: '13:30', arriveTime: '04:30' },
  { airlineCode: 'EK', flightNumber: 'EK 002', callsign: 'UAE2', origin: 'LHR', destination: 'DXB', aircraft: 'A380-800', altitudeFt: 38000, speedKts: 495, progress: 0.35, durationMin: 415, status: 'enroute', terminal: 'Terminal 3', gate: 'Gate 7', departTime: '09:40', arriveTime: '20:35' },
  { airlineCode: 'QR', flightNumber: 'QR 004', callsign: 'QTR4', origin: 'LHR', destination: 'DOH', aircraft: 'A350-1000', altitudeFt: 40000, speedKts: 510, progress: 0.72, durationMin: 400, status: 'enroute', terminal: 'Terminal 4', gate: 'Gate 10', departTime: '15:05', arriveTime: '01:45' },
  { airlineCode: 'AF', flightNumber: 'AF 006', callsign: 'AFR006', origin: 'CDG', destination: 'JFK', aircraft: 'B777-300ER', altitudeFt: 36000, speedKts: 490, progress: 0.52, durationMin: 495, status: 'enroute', terminal: 'Terminal 1', gate: 'Gate 28', departTime: '10:30', arriveTime: '13:45' },
  { airlineCode: 'LH', flightNumber: 'LH 400', callsign: 'DLH400', origin: 'FRA', destination: 'JFK', aircraft: 'B747-8', altitudeFt: 37000, speedKts: 498, progress: 0.67, durationMin: 545, status: 'enroute', terminal: 'Terminal 1', gate: 'Gate B22', departTime: '10:55', arriveTime: '14:00' },
  { airlineCode: 'TK', flightNumber: 'TK 1980', callsign: 'THY1980', origin: 'IST', destination: 'LHR', aircraft: 'A321neo', altitudeFt: 35000, speedKts: 460, progress: 0.46, durationMin: 245, status: 'enroute', terminal: 'Terminal 1', gate: 'Gate A8', departTime: '11:20', arriveTime: '13:25' },
  { airlineCode: 'AC', flightNumber: 'AC 855', callsign: 'ACA855', origin: 'YYZ', destination: 'LHR', aircraft: 'B787-9', altitudeFt: 38000, speedKts: 495, progress: 0.44, durationMin: 430, status: 'enroute', terminal: 'Terminal 1', gate: 'Gate E72', departTime: '19:10', arriveTime: '07:20' },

  // ── Africa & Middle East ──────────────────────────────────────────────────
  { airlineCode: 'ET', flightNumber: 'ET 701', callsign: 'ETH701', origin: 'ADD', destination: 'DXB', aircraft: 'B787-8', altitudeFt: 37000, speedKts: 480, progress: 0.49, durationMin: 240, status: 'enroute', terminal: 'Terminal 2', gate: 'Gate 9', departTime: '08:15', arriveTime: '13:15' },
  { airlineCode: 'QR', flightNumber: 'QR 557', callsign: 'QTR557', origin: 'BOM', destination: 'JFK', aircraft: 'A350-1000', altitudeFt: 39000, speedKts: 502, progress: 0.16, durationMin: 1185, status: 'enroute', terminal: 'Terminal 2', gate: 'Gate 14', departTime: '03:30', arriveTime: '12:45' },

  // ── Asia-Pacific & Americas ───────────────────────────────────────────────
  { airlineCode: 'QF', flightNumber: 'QF 001', callsign: 'QFA1', origin: 'SYD', destination: 'SIN', aircraft: 'A380-800', altitudeFt: 38000, speedKts: 512, progress: 0.59, durationMin: 480, status: 'enroute', terminal: 'Terminal 1', gate: 'Gate 32', departTime: '14:05', arriveTime: '20:05' },
  { airlineCode: 'SQ', flightNumber: 'SQ 231', callsign: 'SIA231', origin: 'SIN', destination: 'SYD', aircraft: 'A380-800', altitudeFt: 39000, speedKts: 515, progress: 0.33, durationMin: 470, status: 'enroute', terminal: 'Terminal 3', gate: 'Gate A5', departTime: '01:10', arriveTime: '11:00' },
  { airlineCode: 'CX', flightNumber: 'CX 101', callsign: 'CPA101', origin: 'HKG', destination: 'SYD', aircraft: 'A350-1000', altitudeFt: 38000, speedKts: 500, progress: 0.57, durationMin: 570, status: 'enroute', terminal: 'Terminal 1', gate: 'Gate 24', departTime: '09:05', arriveTime: '20:35' },
  { airlineCode: 'JL', flightNumber: 'JL 043', callsign: 'JAL43', origin: 'HND', destination: 'LHR', aircraft: 'B777-300ER', altitudeFt: 37000, speedKts: 505, progress: 0.49, durationMin: 870, status: 'enroute', terminal: 'Terminal 3', gate: 'Gate 112', departTime: '01:20', arriveTime: '06:50' },
  { airlineCode: 'NH', flightNumber: 'NH 106', callsign: 'ANA106', origin: 'HND', destination: 'LAX', aircraft: 'B787-9', altitudeFt: 39000, speedKts: 512, progress: 0.65, durationMin: 590, status: 'enroute', terminal: 'Terminal 3', gate: 'Gate 108', departTime: '17:05', arriveTime: '10:15' },
  { airlineCode: 'KE', flightNumber: 'KE 085', callsign: 'KAL85', origin: 'ICN', destination: 'JFK', aircraft: 'B747-8', altitudeFt: 37000, speedKts: 502, progress: 0.42, durationMin: 830, status: 'enroute', terminal: 'Terminal 2', gate: 'Gate 248', departTime: '10:20', arriveTime: '11:40' },
  { airlineCode: 'UA', flightNumber: 'UA 001', callsign: 'UAL1', origin: 'SFO', destination: 'SIN', aircraft: 'B787-9', altitudeFt: 36000, speedKts: 505, progress: 0.38, durationMin: 990, status: 'enroute', terminal: 'International G', gate: 'Gate G5', departTime: '22:35', arriveTime: '06:45' },
  { airlineCode: 'LA', flightNumber: 'LA 8084', callsign: 'LAN8084', origin: 'GRU', destination: 'MAD', aircraft: 'B787-9', altitudeFt: 38000, speedKts: 498, progress: 0.47, durationMin: 615, status: 'enroute', terminal: 'Terminal 3', gate: 'Gate 305', departTime: '22:15', arriveTime: '12:30' },
  { airlineCode: 'QF', flightNumber: 'QF 009', callsign: 'QFA9', origin: 'PER', destination: 'LHR', aircraft: 'B787-9', altitudeFt: 39000, speedKts: 507, progress: 0.36, durationMin: 1020, status: 'enroute', terminal: 'Terminal 3', gate: 'Gate 18', departTime: '18:45', arriveTime: '05:05' },
  { airlineCode: 'AI', flightNumber: 'AI 129', callsign: 'AIC129', origin: 'MAA', destination: 'LHR', aircraft: 'B787-8', altitudeFt: 36000, speedKts: 495, progress: 0.444, durationMin: 615, status: 'enroute', terminal: 'Terminal 4', gate: 'Gate 14', departTime: '02:15', arriveTime: '07:00' },
];

// Drop the accidental duplicate seed at the end and keep first occurrence of each flight number.
const seen = new Set<string>();
const UNIQUE_SEEDS = SEEDS.filter((seed) => {
  const key = seed.flightNumber.replace(/\s+/g, '').toUpperCase();
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
});

export function buildMockLiveFlights(nowMs = Date.now()): LiveFlight[] {
  return UNIQUE_SEEDS.map((seed) => {
    const info = AIRLINES[seed.airlineCode] ?? getAirlineInfo(seed.airlineCode);
    const id = seed.flightNumber.replace(/\s+/g, '').toUpperCase();
    const remainingSeconds = Math.max(0, (1 - seed.progress) * seed.durationMin * 60);
    return {
      id,
      airlineName: info.name,
      airlineCode: info.code,
      logo: info.logo,
      flightNumber: seed.flightNumber,
      callsign: seed.callsign,
      origin: seed.origin,
      destination: seed.destination,
      aircraft: seed.aircraft,
      altitudeFt: seed.altitudeFt,
      speedKts: seed.speedKts,
      progress: seed.progress,
      durationMin: seed.durationMin,
      etaSeconds: Math.round(remainingSeconds),
      status: seed.status ?? 'enroute',
      delayMin: seed.delayMin,
      terminal: seed.terminal,
      gate: seed.gate,
      departTime: seed.departTime,
      arriveTime: seed.arriveTime,
      sampledAt: nowMs,
    };
  });
}

/** Map cities that should stay labelled on the dark radar (the spec's five + context). */
export const RADAR_CITIES: { name: string; lat: number; lon: number; major?: boolean }[] = [
  { name: 'London', lat: 51.5074, lon: -0.1278, major: true },
  { name: 'Paris', lat: 48.8566, lon: 2.3522 },
  { name: 'Istanbul', lat: 41.0082, lon: 28.9784, major: true },
  { name: 'Cairo', lat: 30.0444, lon: 31.2357 },
  { name: 'Dubai', lat: 25.2048, lon: 55.2708, major: true },
  { name: 'Mumbai', lat: 19.076, lon: 72.8777, major: true },
  { name: 'Chennai', lat: 13.0827, lon: 80.2707, major: true },
  { name: 'Delhi', lat: 28.6139, lon: 77.209 },
  { name: 'Bengaluru', lat: 12.9716, lon: 77.5946 },
  { name: 'Karachi', lat: 24.8607, lon: 67.0011 },
  { name: 'Moscow', lat: 55.7558, lon: 37.6173 },
  { name: 'Rome', lat: 41.9028, lon: 12.4964 },
  { name: 'Berlin', lat: 52.52, lon: 13.405 },
  { name: 'Riyadh', lat: 24.7136, lon: 46.6753 },
  { name: 'Tehran', lat: 35.6892, lon: 51.389 },
  { name: 'Bangkok', lat: 13.7563, lon: 100.5018 },
  { name: 'Singapore', lat: 1.3521, lon: 103.8198 },
  { name: 'Kolkata', lat: 22.5726, lon: 88.3639 },
  { name: 'Colombo', lat: 6.9271, lon: 79.8612 },
  { name: 'Nairobi', lat: -1.2921, lon: 36.8219 },
  { name: 'Lagos', lat: 6.5244, lon: 3.3792 },
  { name: 'Madrid', lat: 40.4168, lon: -3.7038 },
  { name: 'Amsterdam', lat: 52.3676, lon: 4.9041 },
  { name: 'Hong Kong', lat: 22.3193, lon: 114.1694 },
  { name: 'Tokyo', lat: 35.6762, lon: 139.6503 },
  { name: 'Sydney', lat: -33.8688, lon: 151.2093 },
  { name: 'New York', lat: 40.7128, lon: -74.006 },
  { name: 'Toronto', lat: 43.6532, lon: -79.3832 },
  { name: 'Sao Paulo', lat: -23.5505, lon: -46.6333 },
  { name: 'Cape Town', lat: -33.9249, lon: 18.4241 },
  { name: 'Perth', lat: -31.9505, lon: 115.8605 },
  { name: 'Los Angeles', lat: 34.0522, lon: -118.2437 },
];
