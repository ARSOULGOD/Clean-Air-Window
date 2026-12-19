import { describe, it, expect } from 'vitest';
import { snapCell, indianAqi, categoryOf, validateLocation } from './air';

describe('snapCell', () => {
  it('snaps Jaipur', () => expect(snapCell(26.9124, 75.7873)).toEqual({ lat: 26.8, lon: 75.6, id: '26.8,75.6' }));
  it('snaps Delhi', () => expect(snapCell(28.6139, 77.209).id).toBe('28.8,77.2'));
  it('handles negative coordinates', () => expect(snapCell(-33.8688, 151.2093).id).toBe('-34.0,151.2'));
  it('never prints -0', () => expect(snapCell(-0.1, -0.1).id).toBe('0.0,0.0'));
});
describe('indianAqi', () => {
  it('matches the CPCB worked example', () => expect(indianAqi(150, 0)).toBe(323));
  it('hits band edges', () => { expect(indianAqi(30, 0)).toBe(50); expect(indianAqi(0, 100)).toBe(100); expect(indianAqi(0, 0)).toBe(0); });
  it('takes the higher sub-index', () => expect(indianAqi(45, 200)).toBe(167));
  it('caps at 500', () => expect(indianAqi(400, 600)).toBe(500));
});
describe('categoryOf', () => {
  it.each([[50, 'Good'], [51, 'Satisfactory'], [100, 'Satisfactory'], [101, 'Moderate'], [200, 'Moderate'], [201, 'Poor'],
    [300, 'Poor'], [301, 'Very Poor'], [400, 'Very Poor'], [401, 'Severe'], [500, 'Severe']])('%i is %s', (aqi, cat) =>
    expect(categoryOf(aqi)).toBe(cat));
});
describe('validateLocation', () => {
  it.each([[91, 0], [-91, 0], [0, 181], [0, -181], [NaN, 0]])('rejects %s,%s', (lat, lon) =>
    expect(() => validateLocation(lat, lon)).toThrow("That location doesn't look right"));
  it('accepts the edges', () => expect(() => validateLocation(90, -180)).not.toThrow());
});
