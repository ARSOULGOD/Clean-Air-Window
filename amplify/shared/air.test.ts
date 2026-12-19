import { describe, it, expect, vi } from 'vitest';
import { snapCell, indianAqi, categoryOf, validateLocation, localHourNow, next24h, bestWindow, formatHour, formatRange, adviceFor, parseForecast, forecastUrl, getForecast, UNAVAILABLE } from './air';
import type { Activity, BestWindow, Forecast, HourAqi } from './air';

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

// 48 hours from 2026-12-20T00:00; AQI from the map, otherwise `base`
const hrs = (aqi: Record<number, number>, base = 300): HourAqi[] => Array.from({ length: 48 }, (_, i) => ({
  time: new Date(Date.UTC(2026, 11, 20, i)).toISOString().slice(0, 16), pm25: 0, pm10: 0, aqi: aqi[i] ?? base }));
const midnight = '2026-12-20T00:00';

describe('bestWindow', () => {
  it('uses the place offset for now, not UTC', () =>
    expect(localHourNow(Date.UTC(2026, 11, 19, 20, 45), 19800)).toBe('2026-12-20T02:00'));
  it('next24h keeps now to now + 23 h', () => {
    const h = next24h(hrs({}), '2026-12-20T05:00');
    expect(h).toHaveLength(24); expect(h[0].time).toBe('2026-12-20T05:00'); expect(h[23].time).toBe('2026-12-21T04:00');
  });
  it('picks the lowest allowed hour and ignores hours outside the preset', () =>
    expect(bestWindow(hrs({ 3: 10, 8: 100 }), 'WALK', midnight)).toMatchObject(
      { start: '2026-12-20T08:00', end: '2026-12-20T09:00', peakAqi: 100, category: 'Satisfactory', verdict: 'GO' }));
  it('breaks ties by the earliest hour', () =>
    expect(bestWindow(hrs({ 8: 100, 14: 100 }), 'WALK', midnight)!.start).toBe('2026-12-20T08:00'));
  it('widens to near-best neighbours, lower first, capped at 4 hours', () =>
    expect(bestWindow(hrs({ 7: 115, 8: 100, 9: 105, 10: 118, 11: 119 }), 'WALK', midnight)).toMatchObject(
      { start: '2026-12-20T07:00', end: '2026-12-20T11:00', peakAqi: 118 }));
  it('compares with the day and names the worst hour', () =>
    expect(bestWindow(hrs({ 8: 100, 20: 400 }), 'WALK', midnight)).toMatchObject(
      { cleanerThanAvgPct: 66, worstTime: '2026-12-20T20:00' }));
  it.each([['WALK', 200, 'GO'], ['WALK', 201, 'TAKE_CARE'], ['WALK', 401, 'LIMIT_TIME'], ['RUN', 100, 'GO'],
    ['RUN', 301, 'LIMIT_TIME'], ['SENSITIVE', 50, 'GO'], ['SENSITIVE', 201, 'LIMIT_TIME']])('%s at %i is %s', (a, aqi, v) =>
    expect(bestWindow(hrs({}, aqi as number), a as Activity, midnight)!.verdict).toBe(v));
  it('at 11 PM it looks at tomorrow and says so', () => {
    const b = bestWindow(hrs({ 32: 90 }), 'WALK', '2026-12-20T23:00')!;
    expect(b.start).toBe('2026-12-21T08:00');
    expect(adviceFor(b, 'WALK', '2026-12-20T23:00')).toBe('Best time for a walk: tomorrow 8–9 AM (Satisfactory).');
  });
  it('ignores a cleaner hour before now', () =>
    expect(bestWindow(hrs({ 7: 10, 9: 100 }), 'WALK', '2026-12-20T08:00')!.start).toBe('2026-12-20T09:00'));
  it('WALK excludes hour 22', () =>
    expect(bestWindow(hrs({ 22: 1 }), 'WALK', midnight)!.start).not.toBe('2026-12-20T22:00'));
  it('never reports a negative % cleaner', () =>
    expect(bestWindow(hrs({ 8: 115 }, 100), 'WALK', midnight)!.cleanerThanAvgPct).toBe(0));
  it('returns null with fewer than 6 allowed hours of data', () =>
    expect(bestWindow(hrs({}).filter(h => h.time < '2026-12-20T11:00'), 'WALK', '2026-12-20T06:00')).toBeNull());
});

describe('formatting', () => {
  it.each([['2026-12-20T06:00', '2026-12-20T09:00', '6–9 AM'], ['2026-12-20T11:00', '2026-12-20T13:00', '11 AM–1 PM'],
    ['2026-12-20T14:00', '2026-12-20T16:00', '2–4 PM'], ['2026-12-20T21:00', '2026-12-20T22:00', '9–10 PM']])(
    'formatRange %s %s', (s, e, out) => expect(formatRange(s, e)).toBe(out));
  it('formatHour handles midnight and noon', () => {
    expect(formatHour('2026-12-20T00:00')).toBe('12 AM'); expect(formatHour('2026-12-20T12:00')).toBe('12 PM');
  });
});

describe('adviceFor', () => {
  const w = (o: Partial<BestWindow> = {}): BestWindow => ({ start: '2026-12-20T14:00', end: '2026-12-20T16:00', peakAqi: 285,
    category: 'Poor', verdict: 'TAKE_CARE', cleanerThanAvgPct: 27, worstTime: '2026-12-20T21:00', ...o });
  const today = '2026-12-20T05:00';
  it('go', () => expect(adviceFor(w({ start: '2026-12-20T06:00', end: '2026-12-20T09:00', peakAqi: 92,
    category: 'Satisfactory', verdict: 'GO' }), 'RUN', today)).toBe('Best time for a run: 6–9 AM (Satisfactory).'));
  it('take care, walk', () => expect(adviceFor(w(), 'WALK', today)).toBe(
    "Best time today: 2–4 PM (Poor, AQI up to 285), 27% cleaner than the day's average here. Keep it short; a well-fitted N95 mask helps."));
  it('take care, run, no % clause at 0', () => expect(adviceFor(w({ cleanerThanAvgPct: 0 }), 'RUN', today)).toBe(
    'Best time today: 2–4 PM (Poor, AQI up to 285). Swap for a brisk walk or keep it under 30 minutes.'));
  it('take care, sensitive', () => expect(adviceFor(w(), 'SENSITIVE', today)).toMatch(/Keep outdoor time short and away from busy roads\.$/));
  it('limit time', () => expect(adviceFor(w({ category: 'Severe', peakAqi: 430, verdict: 'LIMIT_TIME' }), 'WALK', today)).toBe(
    'Even the cleanest time today is Severe (AQI up to 430). If you must go out, go 2–4 PM with an N95 mask and keep it brief. Avoid 9 PM, the worst hour.'));
  it('no "Avoid" when the worst hour is inside the window (flat AQI 500 day)', () =>
    expect(adviceFor(bestWindow(hrs({}, 500), 'WALK', midnight), 'WALK', midnight)).toBe(
    'Even the cleanest time today is Severe (AQI up to 500). If you must go out, go 6–10 AM with an N95 mask and keep it brief.'));
  it('no window', () => expect(adviceFor(null, 'WALK', today)).toBe(
    'Not enough forecast data for this area right now. Try again later.'));
});

describe('forecast', () => {
  const sample = { timezone: 'Asia/Kolkata', utc_offset_seconds: 19800, hourly: {
    time: ['2026-12-19T00:00', '2026-12-19T01:00', '2026-12-19T02:00'], pm2_5: [71.2, null, 60.5], pm10: [71.9, 65.4, null] } };
  it('parses and drops any hour with a null PM value', () => expect(parseForecast(sample, 1000)).toEqual({
    timezone: 'Asia/Kolkata', utcOffsetSeconds: 19800, fetchedAt: 1000,
    hours: [{ time: '2026-12-19T00:00', pm25: 71.2, pm10: 71.9, aqi: 137 }] }));
  it('rejects a wrong shape', () => expect(() => parseForecast({ error: true }, 0)).toThrow());
  it('builds the spec URL', () => expect(forecastUrl(snapCell(26.9124, 75.7873))).toBe(
    'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=26.8&longitude=75.6&hourly=pm2_5,pm10&forecast_days=2&timezone=auto'));

  const old: Forecast = { timezone: 'Asia/Kolkata', utcOffsetSeconds: 19800, fetchedAt: 0, hours: [] };
  it('uses a cache under 3 h old without fetching', async () => {
    const fresh = vi.fn();
    expect(await getForecast(old, fresh, 3 * 3600 - 1)).toEqual({ forecast: old, stale: false });
    expect(fresh).not.toHaveBeenCalled();
  });
  it('refetches at 3 h', async () => {
    const f = { ...old, fetchedAt: 10800 };
    expect(await getForecast(old, async () => f, 10800)).toEqual({ forecast: f, stale: false });
  });
  it('serves the old cache as stale when the fetch fails', async () =>
    expect(await getForecast(old, async () => { throw new Error('timeout'); }, 99999)).toEqual({ forecast: old, stale: true }));
  it('throws the unavailable message with no cache', async () =>
    await expect(getForecast(undefined, async () => { throw new Error('500'); }, 0)).rejects.toThrow(UNAVAILABLE));
});
