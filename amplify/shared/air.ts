export type Activity = 'WALK' | 'RUN' | 'SENSITIVE';
export type Category = 'Good' | 'Satisfactory' | 'Moderate' | 'Poor' | 'Very Poor' | 'Severe';
export interface Cell { lat: number; lon: number; id: string }

const PM25 = [0, 30, 60, 90, 120, 250, 380];
const PM10 = [0, 50, 100, 250, 350, 430, 510];
const INDEX = [0, 50, 100, 200, 300, 400, 500];

function subIndex(value: number, breaks: number[]): number {
  if (value >= breaks[breaks.length - 1]) return 500;
  let i = 1;
  while (value > breaks[i]) i++;
  const frac = (value - breaks[i - 1]) / (breaks[i] - breaks[i - 1]);
  return INDEX[i - 1] + frac * (INDEX[i] - INDEX[i - 1]);
}

export function indianAqi(pm25: number, pm10: number): number {
  return Math.round(Math.max(subIndex(pm25, PM25), subIndex(pm10, PM10)));
}

export function categoryOf(aqi: number): Category {
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Satisfactory';
  if (aqi <= 200) return 'Moderate';
  if (aqi <= 300) return 'Poor';
  if (aqi <= 400) return 'Very Poor';
  return 'Severe';
}

const snap = (x: number) => {
  const s = (Math.round(x / 0.4) * 0.4).toFixed(1);
  return s === '-0.0' ? '0.0' : s;
};

export function snapCell(lat: number, lon: number): Cell {
  const a = snap(lat);
  const b = snap(lon);
  return { lat: Number(a), lon: Number(b), id: `${a},${b}` };
}

export function validateLocation(lat: number, lon: number): void {
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) throw new Error("That location doesn't look right");
}

export type Verdict = 'GO' | 'TAKE_CARE' | 'LIMIT_TIME';
export interface HourAqi { time: string; pm25: number; pm10: number; aqi: number } // time: local "YYYY-MM-DDTHH:00", no offset
export interface BestWindow {
  start: string; end: string; peakAqi: number; category: Category; verdict: Verdict;
  cleanerThanAvgPct: number; worstTime: string;
}

export const PRESETS: Record<Activity, { fromHour: number; toHour: number; goMax: number; careMax: number }> = {
  WALK: { fromHour: 6, toHour: 22, goMax: 200, careMax: 400 },
  RUN: { fromHour: 5, toHour: 21, goMax: 100, careMax: 300 },
  SENSITIVE: { fromHour: 7, toHour: 20, goMax: 50, careMax: 200 },
};

// Parse as UTC so no machine time zone is involved.
const addHours = (time: string, h: number): string =>
  new Date(Date.parse(time + ':00Z') + h * 3600000).toISOString().slice(0, 16);

export function localHourNow(nowMs: number, utcOffsetSeconds: number): string {
  const ms = nowMs + utcOffsetSeconds * 1000;
  return new Date(ms - (((ms % 3600000) + 3600000) % 3600000)).toISOString().slice(0, 16);
}

export function next24h(hours: HourAqi[], nowLocal: string): HourAqi[] {
  const end = addHours(nowLocal, 24);
  return hours.filter(h => h.time >= nowLocal && h.time < end);
}

export function bestWindow(hours: HourAqi[], activity: Activity, nowLocal: string): BestWindow | null {
  const p = PRESETS[activity];
  const allowed = next24h(hours, nowLocal).filter(h => {
    const hr = Number(h.time.slice(11, 13));
    return hr >= p.fromHour && hr < p.toHour;
  });
  if (allowed.length < 6) return null;
  const byTime = new Map(allowed.map(h => [h.time, h.aqi]));

  let min = allowed[0];
  let worst = allowed[0];
  for (const h of allowed) {
    if (h.aqi < min.aqi) min = h;
    if (h.aqi > worst.aqi) worst = h;
  }
  const limit = Math.max(min.aqi * 1.1, min.aqi + 20);
  let start = min.time;
  let end = addHours(min.time, 1);
  let peak = min.aqi;
  for (let n = 1; n < 4; n++) {
    const before = byTime.get(addHours(start, -1));
    const after = byTime.get(end);
    const canBefore = before !== undefined && before <= limit;
    const canAfter = after !== undefined && after <= limit;
    if (!canBefore && !canAfter) break;
    if (canBefore && (!canAfter || before <= after!)) {
      start = addHours(start, -1);
      peak = Math.max(peak, before);
    } else {
      peak = Math.max(peak, after!);
      end = addHours(end, 1);
    }
  }

  const dayAvg = allowed.reduce((s, h) => s + h.aqi, 0) / allowed.length;
  const cleanerThanAvgPct = dayAvg === 0 ? 0 : Math.max(0, Math.round((dayAvg - peak) / dayAvg * 100));
  const verdict: Verdict = peak <= p.goMax ? 'GO' : peak <= p.careMax ? 'TAKE_CARE' : 'LIMIT_TIME';
  return { start, end, peakAqi: peak, category: categoryOf(peak), verdict, cleanerThanAvgPct, worstTime: worst.time };
}

export function formatHour(time: string): string {
  const h = Number(time.slice(11, 13));
  return `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
}

export function formatRange(start: string, end: string): string {
  const [s, sp] = formatHour(start).split(' ');
  const [e, ep] = formatHour(end).split(' ');
  return sp === ep ? `${s}–${e} ${ep}` : `${s} ${sp}–${e} ${ep}`;
}

const GO_NOUN: Record<Activity, string> = { WALK: 'a walk', RUN: 'a run', SENSITIVE: 'going out' };
const CARE_TAIL: Record<Activity, string> = {
  WALK: 'Keep it short; a well-fitted N95 mask helps.',
  RUN: 'Swap for a brisk walk or keep it under 30 minutes.',
  SENSITIVE: 'Keep outdoor time short and away from busy roads.',
};

export function adviceFor(best: BestWindow | null, activity: Activity, nowLocal: string): string {
  if (!best) return 'Not enough forecast data for this area right now. Try again later.';
  const tomorrow = best.start.slice(0, 10) > nowLocal.slice(0, 10);
  const day = tomorrow ? 'tomorrow' : 'today';
  const range = formatRange(best.start, best.end);
  if (best.verdict === 'GO') {
    return `Best time for ${GO_NOUN[activity]}: ${tomorrow ? 'tomorrow ' : ''}${range} (${best.category}).`;
  }
  if (best.verdict === 'TAKE_CARE') {
    const pct = best.cleanerThanAvgPct > 0 ? `, ${best.cleanerThanAvgPct}% cleaner than the day's average here` : '';
    return `Best time ${day}: ${range} (${best.category}, AQI up to ${best.peakAqi})${pct}. ${CARE_TAIL[activity]}`;
  }
  const avoid = best.worstTime >= best.start && best.worstTime < best.end
    ? '' : ` Avoid ${formatHour(best.worstTime)}, the worst hour.`;
  return `Even the cleanest time ${day} is ${best.category} (AQI up to ${best.peakAqi}). If you must go out, go ${range} with an N95 mask and keep it brief.${avoid}`;
}

export interface Forecast { timezone: string; utcOffsetSeconds: number; fetchedAt: number; hours: HourAqi[] } // fetchedAt: epoch s
export const UNAVAILABLE = 'Air-quality data is unavailable right now, try again in a minute';

export function forecastUrl(cell: Cell): string {
  const [lat, lon] = cell.id.split(',');
  return `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&hourly=pm2_5,pm10&forecast_days=2&timezone=auto`;
}

export function parseForecast(json: unknown, fetchedAt: number): Forecast {
  const j = json as { timezone?: unknown; utc_offset_seconds?: unknown; hourly?: { time?: unknown; pm2_5?: unknown; pm10?: unknown } } | null;
  const h = j?.hourly;
  if (typeof j?.timezone !== 'string' || typeof j.utc_offset_seconds !== 'number'
    || !Array.isArray(h?.time) || !Array.isArray(h.pm2_5) || !Array.isArray(h.pm10)) throw new Error('Unexpected forecast shape');
  const hours: HourAqi[] = [];
  const { time: times, pm2_5, pm10: pm10s } = h as { time: string[]; pm2_5: unknown[]; pm10: unknown[] };
  times.forEach((time, i) => {
    const pm25 = pm2_5[i], pm10 = pm10s[i];
    // a gap is dropped, never AQI 0, or it would look like the cleanest hour
    if (typeof pm25 === 'number' && typeof pm10 === 'number' && Number.isFinite(pm25) && Number.isFinite(pm10)) hours.push({ time, pm25, pm10, aqi: indianAqi(pm25, pm10) });
  });
  return { timezone: j.timezone, utcOffsetSeconds: j.utc_offset_seconds, fetchedAt, hours };
}

export async function fetchForecast(cell: Cell, nowS: number): Promise<Forecast> {
  const res = await fetch(forecastUrl(cell), { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`Open-Meteo returned ${res.status}`);
  return parseForecast(await res.json(), nowS);
}

export async function getForecast(cached: Forecast | undefined, fetchFresh: () => Promise<Forecast>, nowS: number):
  Promise<{ forecast: Forecast; stale: boolean }> {
  if (cached && nowS - cached.fetchedAt < 3 * 3600) return { forecast: cached, stale: false };
  try {
    return { forecast: await fetchFresh(), stale: false };
  } catch {
    if (cached) return { forecast: cached, stale: true };
    throw new Error(UNAVAILABLE);
  }
}
