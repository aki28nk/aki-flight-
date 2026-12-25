import { describe, expect, it } from 'vitest';
import {
  labelForAirport,
  normalizePlaceText,
  resolutionForIata,
  resolveAirports,
  resolveTopAirport,
} from '../services/airports/airportResolver';
import { getAirport } from '../data/airports';

describe('normalizePlaceText', () => {
  it('lowercases, strips punctuation and expands common aliases', () => {
    expect(normalizePlaceText('Chennai, India')).toBe('chennai india');
    expect(normalizePlaceText('London, UK')).toBe('london united kingdom');
    expect(normalizePlaceText('  NEW   York, USA ')).toBe('new york united states');
    expect(normalizePlaceText('Dubai, UAE')).toBe('dubai united arab emirates');
    expect(normalizePlaceText('Zürich')).toBe('zurich');
  });
});

describe('resolveAirports', () => {
  it('auto-resolves "Chennai, India" to MAA', () => {
    const top = resolveTopAirport('Chennai, India');
    expect(top).not.toBeNull();
    expect(top?.airport.iata).toBe('MAA');
    expect(top?.airport.name).toMatch(/Chennai International/);
    expect(top?.matchedBy).toBe('city');
    expect(top?.placeLabel).toBe('Chennai, India');
  });

  it('auto-resolves "London, UK" to LHR and lists London metro alternates', () => {
    const results = resolveAirports('London, UK');
    expect(results[0]?.airport.iata).toBe('LHR');
    expect(results[0]?.airport.name).toBe('Heathrow Airport');
    expect(results[0]?.matchedBy).toBe('city');
    expect(results[0]?.placeLabel).toBe('London, UK');
    const codes = results.map((r) => r.airport.iata);
    expect(codes).toContain('LHR');
    // Metro alternates around London should appear with lower confidence.
    expect(results.some((r) => r.matchedBy === 'nearby')).toBe(true);
  });

  it('resolves an exact IATA code directly with top confidence', () => {
    const top = resolveTopAirport('maa');
    expect(top?.airport.iata).toBe('MAA');
    expect(top?.matchedBy).toBe('iata');
    expect(top?.confidence).toBeGreaterThan(1);
  });

  it('resolves airport names like Heathrow and Changi', () => {
    expect(resolveTopAirport('Heathrow')?.airport.iata).toBe('LHR');
    expect(resolveTopAirport('Changi')?.airport.iata).toBe('SIN');
    expect(resolveTopAirport('Kempegowda')?.airport.iata).toBe('BLR');
  });

  it('returns an empty list for blank or unknown queries', () => {
    expect(resolveAirports('   ')).toEqual([]);
    expect(resolveAirports('zzzzqqq')).toEqual([]);
  });

  it('builds a resolution from a known IATA and rejects unknown codes', () => {
    const resolved = resolutionForIata('LHR');
    expect(resolved?.airport.name).toBe('Heathrow Airport');
    expect(resolved?.matchedBy).toBe('iata');
    expect(resolutionForIata('ZZZ')).toBeNull();
  });
});

describe('labelForAirport', () => {
  it('prefers friendly city labels where available', () => {
    expect(labelForAirport(getAirport('MAA')!)).toBe('Chennai, India');
    expect(labelForAirport(getAirport('LHR')!)).toBe('London, UK');
    expect(labelForAirport(getAirport('DXB')!)).toMatch(/Dubai/);
  });
});
