import type { AirlineLogoKey } from './airlineLogos';

export interface AirlineInfo {
  code: string;
  name: string;
  logo: AirlineLogoKey;
}

export const AIRLINES: Record<string, AirlineInfo> = {
  AI: { code: 'AI', name: 'AIR INDIA', logo: 'airindia' },
  EK: { code: 'EK', name: 'EMIRATES', logo: 'emirates' },
  BA: { code: 'BA', name: 'BRITISH AIRWAYS', logo: 'britishairways' },
  SQ: { code: 'SQ', name: 'SINGAPORE AIRLINES', logo: 'singaporeairlines' },
  '6E': { code: '6E', name: 'INDIGO', logo: 'indigo' },
  QR: { code: 'QR', name: 'QATAR AIRWAYS', logo: 'qatarairways' },
  IX: { code: 'IX', name: 'AIR INDIA EXPRESS', logo: 'airindia' },
  UK: { code: 'UK', name: 'VISTARA', logo: 'generic' },
  EY: { code: 'EY', name: 'ETIHAD AIRWAYS', logo: 'generic' },
  SV: { code: 'SV', name: 'SAUDIA', logo: 'generic' },
  WY: { code: 'WY', name: 'OMAN AIR', logo: 'generic' },
  GF: { code: 'GF', name: 'GULF AIR', logo: 'generic' },
  TK: { code: 'TK', name: 'TURKISH AIRLINES', logo: 'generic' },
  LH: { code: 'LH', name: 'LUFTHANSA', logo: 'generic' },
  AF: { code: 'AF', name: 'AIR FRANCE', logo: 'generic' },
  KL: { code: 'KL', name: 'KLM', logo: 'generic' },
  LX: { code: 'LX', name: 'SWISS', logo: 'generic' },
  OS: { code: 'OS', name: 'AUSTRIAN AIRLINES', logo: 'generic' },
  ET: { code: 'ET', name: 'ETHIOPIAN AIRLINES', logo: 'generic' },
  MS: { code: 'MS', name: 'EGYPTAIR', logo: 'generic' },
  KQ: { code: 'KQ', name: 'KENYA AIRWAYS', logo: 'generic' },
  SA: { code: 'SA', name: 'SOUTH AFRICAN AIRWAYS', logo: 'generic' },
  QF: { code: 'QF', name: 'QANTAS', logo: 'generic' },
  NZ: { code: 'NZ', name: 'AIR NEW ZEALAND', logo: 'generic' },
  CX: { code: 'CX', name: 'CATHAY PACIFIC', logo: 'generic' },
  JL: { code: 'JL', name: 'JAPAN AIRLINES', logo: 'generic' },
  NH: { code: 'NH', name: 'ANA', logo: 'generic' },
  KE: { code: 'KE', name: 'KOREAN AIR', logo: 'generic' },
  TG: { code: 'TG', name: 'THAI AIRWAYS', logo: 'generic' },
  MH: { code: 'MH', name: 'MALAYSIA AIRLINES', logo: 'generic' },
  GA: { code: 'GA', name: 'GARUDA INDONESIA', logo: 'generic' },
  PR: { code: 'PR', name: 'PHILIPPINE AIRLINES', logo: 'generic' },
  UA: { code: 'UA', name: 'UNITED AIRLINES', logo: 'generic' },
  DL: { code: 'DL', name: 'DELTA AIR LINES', logo: 'generic' },
  AA: { code: 'AA', name: 'AMERICAN AIRLINES', logo: 'generic' },
  AC: { code: 'AC', name: 'AIR CANADA', logo: 'generic' },
  LA: { code: 'LA', name: 'LATAM', logo: 'generic' },
  AM: { code: 'AM', name: 'AEROMEXICO', logo: 'generic' },
};

export function getAirlineInfo(code: string): AirlineInfo {
  const key = code.toUpperCase();
  return AIRLINES[key] ?? { code: key, name: key, logo: 'generic' };
}

const HOME_CARRIER_BY_COUNTRY: Record<string, string> = {
  IN: 'AI',
  GB: 'BA',
  AE: 'EK',
  QA: 'QR',
  SG: 'SQ',
  SA: 'SV',
  TR: 'TK',
  DE: 'LH',
  FR: 'AF',
  NL: 'KL',
  CH: 'LX',
  AT: 'OS',
  ET: 'ET',
  EG: 'MS',
  KE: 'KQ',
  ZA: 'SA',
  AU: 'QF',
  NZ: 'NZ',
  HK: 'CX',
  JP: 'JL',
  KR: 'KE',
  TH: 'TG',
  MY: 'MH',
  ID: 'GA',
  PH: 'PR',
  US: 'UA',
  CA: 'AC',
  BR: 'LA',
  MX: 'AM',
};

export function homeCarrierForCountry(countryCode: string): string {
  return HOME_CARRIER_BY_COUNTRY[countryCode.toUpperCase()] ?? 'AI';
}

export const CABIN_MULTIPLIERS = {
  Economy: 1,
  Business: 2.65,
  First: 4.4,
} as const;
