# Clear Air Window Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship Clear Air Window, a one-screen web app that gives the cleanest 1–4 hour window in the next 24 hours on India's AQI scale for a chosen activity, live on Amplify by Sun 20 Dec 2026 21:00 IST.

**Architecture:** A React + Vite page on Amplify Hosting calls one AppSync custom query, `getAirWindow`. Its Lambda snaps the location to a 0.4° cell, serves the forecast from a DynamoDB cache (filling it from Open-Meteo when missing or 3 h old) and computes AQI, best window and advice with pure functions in `amplify/shared/air.ts`. An hourly scheduled Lambda refreshes recently used cells.

**Tech Stack:** TypeScript; Amplify Gen 2 (`@aws-amplify/backend` ~1.19, `ampx` CLI) from `aws-samples/amplify-vite-react-template`; AppSync; Lambda (Node, global `fetch`); DynamoDB via `aws-cdk-lib` and `@aws-sdk/lib-dynamodb`; EventBridge via `defineFunction({ schedule })`; React 18 + Vite 7; Vitest.

**Spec:** `docs/clear-air-window-design.md`. Read it first; this plan does not repeat its reasoning. Context: `HANDOFF.md`.

## Schedule

| Slot (IST) | Tasks |
| --- | --- |
| Sat 13:30–14:30 | Task 0 (Arnav), Task 1 |
| Sat 14:30–17:30 | Tasks 2, 3, 4, 5 |
| Sat 17:30–19:00 | Task 6 |
| Sat 20:00–24:00 | Tasks 7, 8, 9 |
| Sun 09:00–12:00 | Finish Task 8 states, mobile check, accessibility labels |
| Sun 12:00–21:00 | Buffer, video, Task 10, submit |

Task 0 is done. Task 1 step 5 and Task 5 onward deploy with the `amplify-admin` profile it set up.

## Global Constraints

- Region `ap-south-1`. Sandbox runs as `npx ampx sandbox --profile amplify-admin`.
- Stop and ask Arnav before pushing to GitHub and before anything that costs money beyond the free credits.
- Repo is public; history starts with a fresh `git init` (first commit after 17 Dec 2026 08:00 IST; no template history).
- Plain CSS; no UI, chart or component library. The hourly strip is 24 divs.
- No accounts: the template's `amplify/auth` is removed; API auth is the public API key, `expiresInDays: 30`.
- Forecast URL, exactly: `https://air-quality-api.open-meteo.com/v1/air-quality?latitude={cellLat}&longitude={cellLon}&hourly=pm2_5,pm10&forecast_days=2&timezone=auto`. Fetch timeout 5 s.
- The UI calls it "India AQI (hourly PM estimate)". Category names are always printed next to their colours.
- Credit Open-Meteo, CAMS and GeoNames in the footer and the README.
- Advice is general, never medical. The only advice copy is the set fixed in Task 3.
- `get-air-window`: timeout 10 s, memory 256 MB. `refresh-cells`: timeout 60 s, schedule `every 1h`. Both `resourceGroupName: 'data'`.
- Cache: fresh if `fetchedAt` is under 3 h old at request time. The refresh job refetches cells requested in the last 24 h whose `fetchedAt` is older than 2 h. TTL attribute `expiresAt = lastRequestedAt + 3 days`.
- Unit tests cover the pure module only (`amplify/shared/air.test.ts`). Lambdas and UI are checked by running them.

## Calls this plan makes (not spelled out in the spec)

- `best` is nullable. With fewer than 6 allowed hours of data, `best` is `null` and `advice` says why (the spec's edge-case table asks for "no window", which a required field can't express; the spec is updated).
- An hour is allowed when `fromHour <= localHour < toHour`. Walk 06:00–22:00 means the last allowed hour starts at 21:00.
- `end` is exclusive: the end of the window's last hour. Hours 06, 07, 08 give `end` `…T09:00`, shown "6–9 AM".
- Widening adds the lower-AQI neighbour first; ties go to the earlier one.
- `cleanerThanAvgPct` is clamped at 0 or above (0 when `dayAvg` is 0). Advice drops the "% cleaner" clause when it is 0.
- The "Avoid {hour}" sentence is left out when the worst hour falls inside the window (a flat day, such as AQI capped at 500 every hour, would otherwise say "go 6–10 AM … Avoid 6 AM").
- When the window starts on a later date than now (checking late at night), the advice says "tomorrow" instead of "today" and the card shows "Tomorrow".
- The cache item also stores `utcOffsetSeconds`, needed to compute "now" in the place's local time.
- City search asks Open-Meteo with `countryCode=IN` first and repeats without it when nothing comes back, so places outside India still work.
- Geolocation results are labelled "Your location" (Open-Meteo has no reverse geocoding); searched places are labelled "{name} area".
- A saved place in `localStorage` is used on load instead of asking for location again; "Use my location" asks again.
- The frontend imports `formatRange` and `formatHour` from `amplify/shared/air.ts`, so times read the same in the advice and on the card.

## Review Focus

1. A forecast hour with a null PM value is dropped, never counted as AQI 0. Otherwise a data gap becomes "the cleanest hour". Test in Task 4.
2. "Now" is the place's local hour from `utc_offset_seconds`, not the Lambda's UTC clock (5 h 30 min off for India). Test in Task 3.
3. Open-Meteo down or slow: serve the cached forecast with `stale: true`; with no cache, show the one-sentence error. Test in Task 4.
4. Late at night, or with an old cache, fewer than 6 allowed hours remain: `best` is null with a reason, never a window in the past. Test in Task 3.
5. Places outside India (negative latitude or longitude) snap to the right cell id. Test in Task 2.

---

### Task 0 (done 19 Dec): AWS access

- [x] AWS account on the free plan ($100 credits). Its sign-up already created an organisation, IAM Identity Center and a project account in `ap-south-1`, so no extra Identity Center user is needed.
- [x] AWS CLI 2.44.5 installed without sudo: `~/.local/aws-cli`, binary in `~/.local/bin`.
- [x] Profile `amplify-admin` created with `aws login --profile amplify-admin --region ap-south-1`: the CLI reuses the console session on the project account's full-access role.
- [x] Check: `aws sts get-caller-identity --profile amplify-admin` prints the project account id.
- [ ] Student verification, if the WinterHacks rules ask for it (Arnav).
- When credentials expire, run `aws login --profile amplify-admin` and approve in the browser.

### Task 1: Scaffold the repo

**Files:**
- Create: all template files except `.git/`, `amplify/auth/`, `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`
- Modify: `amplify/backend.ts`, `package.json`, `src/App.tsx`
- Keep untouched: `HANDOFF.md`, `docs/`

**Interfaces:**
- Produces: a git repo where `npx tsc --noEmit -p amplify` passes and `npm test` runs Vitest.

- [x] **Step 1: Copy the template in**

Run: `git clone --depth 1 https://github.com/aws-samples/amplify-vite-react-template <scratchpad>/template`, then copy everything except `.git/` into the project root without overwriting `docs/` or `HANDOFF.md`. Delete `amplify/auth/`, `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`.

- [x] **Step 2: Strip what the design doesn't use**

`amplify/backend.ts`: `defineBackend({ data })` (no `auth`). `package.json`: name `clear-air-window`; remove `@aws-amplify/ui-react`; add devDependencies `vitest`, `aws-cdk-lib`, `constructs` and dependencies `@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`; add script `"test": "vitest run"`. `src/App.tsx`: placeholder `<main><h1>Clear Air Window</h1></main>` with no data client (the Todo model stays in the schema until Task 5).

- [x] **Step 3: Install and check**

Run: `npm install && npx tsc --noEmit -p amplify`
Expected: no errors.

- [x] **Step 4: First commit**

```bash
git init -b main
git add -A
git commit -m "Start from the Amplify Gen 2 React + Vite template"
```

- [x] **Step 5 (once Task 0 is done): Start the sandbox**

Run in the background: `npx ampx sandbox --profile amplify-admin`
Expected: deploy finishes and `amplify_outputs.json` appears. If it reports that `ap-south-1` isn't bootstrapped, follow the link it prints, or run `npx aws-cdk@latest bootstrap aws://<account-id>/ap-south-1 --profile amplify-admin`, then restart. Then `npm run dev` serves the placeholder page.

### Task 2: AQI maths

**Files:**
- Create: `amplify/shared/air.ts`
- Test: `amplify/shared/air.test.ts`

**Interfaces:**
- Produces:
```ts
export type Activity = 'WALK' | 'RUN' | 'SENSITIVE';
export type Category = 'Good' | 'Satisfactory' | 'Moderate' | 'Poor' | 'Very Poor' | 'Severe';
export interface Cell { lat: number; lon: number; id: string }
export function snapCell(lat: number, lon: number): Cell;
export function indianAqi(pm25: number, pm10: number): number;   // integer 0–500
export function categoryOf(aqi: number): Category;
export function validateLocation(lat: number, lon: number): void; // throws Error("That location doesn't look right")
```

- [x] **Step 1: Write the failing tests**

The test file imports `describe, it, expect, vi` from `vitest` and everything it uses from `./air` (Tasks 3 and 4 extend both lists).

```ts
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
```

- [x] **Step 2: Run to see them fail**

Run: `npx vitest run amplify/shared`
Expected: FAIL, cannot resolve `./air`.

- [x] **Step 3: Implement in `amplify/shared/air.ts`**

Breakpoints from the spec: PM2.5 `[0, 30, 60, 90, 120, 250, 380]`, PM10 `[0, 50, 100, 250, 350, 430, 510]`, index `[0, 50, 100, 200, 300, 400, 500]`. Linear interpolation inside the band, 500 above the last breakpoint, `Math.round`. Cell: `Math.round(x / 0.4) * 0.4`, each part printed with `toFixed(1)` (normalise `-0` to `0`), id `"{lat},{lon}"`, and `lat`/`lon` are the printed values as numbers.

- [x] **Step 4: Run to see them pass**

Run: `npx vitest run amplify/shared`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add amplify/shared
git commit -m "Add India AQI maths and grid snapping"
```

### Task 3: Best window and advice

**Files:**
- Modify: `amplify/shared/air.ts`
- Test: `amplify/shared/air.test.ts`

**Interfaces:**
- Consumes: `Activity`, `Category`, `categoryOf` (Task 2).
- Produces:
```ts
export type Verdict = 'GO' | 'TAKE_CARE' | 'LIMIT_TIME';
export interface HourAqi { time: string; pm25: number; pm10: number; aqi: number } // time: local "YYYY-MM-DDTHH:00", no offset
export interface BestWindow { start: string; end: string; peakAqi: number; category: Category; verdict: Verdict;
  cleanerThanAvgPct: number; worstTime: string }
export const PRESETS: Record<Activity, { fromHour: number; toHour: number; goMax: number; careMax: number }>;
export function localHourNow(nowMs: number, utcOffsetSeconds: number): string; // floored, same format as HourAqi.time
export function next24h(hours: HourAqi[], nowLocal: string): HourAqi[];       // nowLocal <= time < nowLocal + 24 h
export function bestWindow(hours: HourAqi[], activity: Activity, nowLocal: string): BestWindow | null;
export function formatHour(time: string): string;               // "6 AM", "12 PM", "12 AM"
export function formatRange(start: string, end: string): string; // "6–9 AM", "11 AM–1 PM" (en dash)
export function adviceFor(best: BestWindow | null, activity: Activity, nowLocal: string): string; // nowLocal decides "today" vs "tomorrow"
```
`PRESETS`: WALK `{ 6, 22, 200, 400 }`, RUN `{ 5, 21, 100, 300 }`, SENSITIVE `{ 7, 20, 50, 200 }`. Verdict: peak ≤ `goMax` is GO, ≤ `careMax` is TAKE_CARE, otherwise LIMIT_TIME.

- [x] **Step 1: Write the failing tests**

```ts
// 48 hours from 2026-12-20T00:00; AQI from the map, otherwise `base`
const hrs = (aqi: Record<number, number>, base = 300): HourAqi[] => Array.from({ length: 48 }, (_, i) => ({
  time: new Date(Date.UTC(2026, 11, 20, i)).toISOString().slice(0, 16), pm25: 0, pm10: 0, aqi: aqi[i] ?? base }));
const midnight = '2026-12-20T00:00';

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
it('never reports a negative % cleaner', () =>
  expect(bestWindow(hrs({ 8: 115 }, 100), 'WALK', midnight)!.cleanerThanAvgPct).toBe(0));
it('returns null with fewer than 6 allowed hours of data', () =>
  expect(bestWindow(hrs({}).filter(h => h.time < '2026-12-20T11:00'), 'WALK', '2026-12-20T06:00')).toBeNull());

it.each([['2026-12-20T06:00', '2026-12-20T09:00', '6–9 AM'], ['2026-12-20T11:00', '2026-12-20T13:00', '11 AM–1 PM'],
  ['2026-12-20T14:00', '2026-12-20T16:00', '2–4 PM'], ['2026-12-20T21:00', '2026-12-20T22:00', '9–10 PM']])(
  'formatRange %s %s', (s, e, out) => expect(formatRange(s, e)).toBe(out));
it('formatHour handles midnight and noon', () => {
  expect(formatHour('2026-12-20T00:00')).toBe('12 AM'); expect(formatHour('2026-12-20T12:00')).toBe('12 PM');
});

const w = (o: Partial<BestWindow> = {}): BestWindow => ({ start: '2026-12-20T14:00', end: '2026-12-20T16:00', peakAqi: 285,
  category: 'Poor', verdict: 'TAKE_CARE', cleanerThanAvgPct: 27, worstTime: '2026-12-20T21:00', ...o });
const today = '2026-12-20T05:00';
it('advice: go', () => expect(adviceFor(w({ start: '2026-12-20T06:00', end: '2026-12-20T09:00', peakAqi: 92,
  category: 'Satisfactory', verdict: 'GO' }), 'RUN', today)).toBe('Best time for a run: 6–9 AM (Satisfactory).'));
it('advice: take care, walk', () => expect(adviceFor(w(), 'WALK', today)).toBe(
  "Best time today: 2–4 PM (Poor, AQI up to 285), 27% cleaner than the day's average here. Keep it short; a well-fitted N95 mask helps."));
it('advice: take care, run, no % clause at 0', () => expect(adviceFor(w({ cleanerThanAvgPct: 0 }), 'RUN', today)).toBe(
  'Best time today: 2–4 PM (Poor, AQI up to 285). Swap for a brisk walk or keep it under 30 minutes.'));
it('advice: take care, sensitive', () => expect(adviceFor(w(), 'SENSITIVE', today)).toMatch(/Keep outdoor time short and away from busy roads\.$/));
it('advice: limit time', () => expect(adviceFor(w({ category: 'Severe', peakAqi: 430, verdict: 'LIMIT_TIME' }), 'WALK', today)).toBe(
  'Even the cleanest time today is Severe (AQI up to 430). If you must go out, go 2–4 PM with an N95 mask and keep it brief. Avoid 9 PM, the worst hour.'));
it('advice: no "Avoid" when the worst hour is inside the window (flat AQI 500 day)', () =>
  expect(adviceFor(bestWindow(hrs({}, 500), 'WALK', midnight), 'WALK', midnight)).toBe(
  'Even the cleanest time today is Severe (AQI up to 500). If you must go out, go 6–10 AM with an N95 mask and keep it brief.'));
it('advice: no window', () => expect(adviceFor(null, 'WALK', today)).toBe(
  'Not enough forecast data for this area right now. Try again later.'));
```

- [x] **Step 2: Run to see them fail**

Run: `npx vitest run amplify/shared`
Expected: the new tests FAIL (functions not exported); Task 2's still pass.

- [x] **Step 3: Implement**

`bestWindow` follows the spec's steps 1–6 with the calls above: filter with `next24h`, keep allowed hours, return `null` if fewer than 6, pick the minimum (earliest on ties), widen to the allowed hour exactly one hour before or after the window edge while its AQI ≤ `max(best * 1.1, best + 20)` and the window is under 4 hours, `dayAvg` over the allowed hours, `worstTime` the highest allowed hour (earliest on ties). Do time arithmetic by parsing `time + ':00Z'` as UTC and printing back with `toISOString().slice(0, 16)`, so no local time zone is involved. Advice templates (GO nouns: WALK "a walk", RUN "a run", SENSITIVE "going out"; TAKE_CARE tails: WALK "Keep it short; a well-fitted N95 mask helps.", RUN "Swap for a brisk walk or keep it under 30 minutes.", SENSITIVE "Keep outdoor time short and away from busy roads."):

```text
GO          Best time for {noun}: [tomorrow ]{range} ({category}).
TAKE_CARE   Best time {day}: {range} ({category}, AQI up to {peak})[, {pct}% cleaner than the day's average here]. {tail}
LIMIT_TIME  Even the cleanest time {day} is {category} (AQI up to {peak}). If you must go out, go {range} with an N95 mask and keep it brief.[ Avoid {worst hour}, the worst hour.]
null        Not enough forecast data for this area right now. Try again later.
```

`{day}` is "tomorrow" when `best.start`'s date is later than `nowLocal`'s, otherwise "today"; `[tomorrow ]` follows the same rule. The "Avoid" sentence appears only when `worstTime` is outside `[start, end)`.

- [x] **Step 4: Run to see them pass**

Run: `npx vitest run amplify/shared`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add amplify/shared
git commit -m "Add best-window search and advice copy"
```

### Task 4: Forecast parsing and the cache rule

**Files:**
- Modify: `amplify/shared/air.ts`
- Test: `amplify/shared/air.test.ts`

**Interfaces:**
- Consumes: `Cell`, `snapCell`, `indianAqi` (Task 2); `HourAqi` (Task 3).
- Produces:
```ts
export interface Forecast { timezone: string; utcOffsetSeconds: number; fetchedAt: number; hours: HourAqi[] } // fetchedAt: epoch s
export const UNAVAILABLE = 'Air-quality data is unavailable right now, try again in a minute';
export function forecastUrl(cell: Cell): string;
export function parseForecast(json: unknown, fetchedAt: number): Forecast;  // throws on a wrong shape
export function fetchForecast(cell: Cell, nowS: number): Promise<Forecast>; // AbortSignal.timeout(5000); non-200 throws
export function getForecast(cached: Forecast | undefined, fetchFresh: () => Promise<Forecast>, nowS: number):
  Promise<{ forecast: Forecast; stale: boolean }>;
```

- [x] **Step 1: Write the failing tests**

```ts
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
```

- [x] **Step 2: Run to see them fail**

Run: `npx vitest run amplify/shared`
Expected: the new tests FAIL.

- [x] **Step 3: Implement** the four functions with the signatures above. `forecastUrl` uses the cell's printed values (`id` parts).

- [x] **Step 4: Run to see them pass**

Run: `npx vitest run amplify/shared`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add amplify/shared
git commit -m "Add forecast parsing and cache freshness rule"
```

### Task 5: ForecastCache table, get-air-window Lambda and schema (needs Task 0)

**Files:**
- Create: `amplify/functions/get-air-window/resource.ts`, `amplify/functions/get-air-window/handler.ts`
- Modify: `amplify/data/resource.ts`, `amplify/backend.ts`

**Interfaces:**
- Consumes: everything exported by Tasks 2–4.
- Produces: query `getAirWindow(lat: Float!, lon: Float!, activity: Activity!): AirWindow`, schema as in the spec with `best: a.ref('Window')` (nullable). `backend.ts` exports `backend` and holds `table` (Task 6 adds a second function to it). Cache item: `{ cellId, timezone, utcOffsetSeconds, hours: HourAqi[], fetchedAt, lastRequestedAt, expiresAt }`, numbers in epoch seconds.

- [x] **Step 1: Function resource**

`defineFunction({ name: 'get-air-window', entry: './handler.ts', timeoutSeconds: 10, memoryMB: 256, resourceGroupName: 'data' })`, exported as `getAirWindow`.

- [x] **Step 2: Schema**

Replace the Todo model in `amplify/data/resource.ts` with the spec's types and query. Keep `defaultAuthorizationMode: 'apiKey'` and `expiresInDays: 30`.

- [x] **Step 3: Table in `amplify/backend.ts`**

```ts
export const backend = defineBackend({ data, getAirWindow });
const fn = backend.getAirWindow.resources.lambda;
export const table = new Table(Stack.of(fn), 'ForecastCache', {
  partitionKey: { name: 'cellId', type: AttributeType.STRING },
  billingMode: BillingMode.PAY_PER_REQUEST, timeToLiveAttribute: 'expiresAt', removalPolicy: RemovalPolicy.DESTROY });
table.grantReadWriteData(fn);
backend.getAirWindow.addEnvironment('CACHE_TABLE', table.tableName);
```
The table sits in the function's own stack (the data stack, via `resourceGroupName`), which avoids the circular dependency the spec warns about.

- [x] **Step 4: Handler**

`export const handler: Schema['getAirWindow']['functionHandler']`: `validateLocation` → `snapCell` → `GetCommand` on `CACHE_TABLE` → `getForecast(item, () => fetchForecast(cell, nowS), nowS)` → one `PutCommand` with the forecast plus `lastRequestedAt = nowS` and `expiresAt = nowS + 3 * 86400` → `nowLocal = localHourNow(Date.now(), forecast.utcOffsetSeconds)` → return `{ cellId, timezone, fetchedAt: ISO string of fetchedAt, stale, hours: next24h(...)` with `category: categoryOf(aqi)` added, `best: bestWindow(...)`, `advice: adviceFor(best, activity, nowLocal) }`.

- [x] **Step 5: Type-check and unit tests**

Run: `npx tsc --noEmit -p amplify && npm test`
Expected: no type errors; all tests PASS.

- [x] **Step 6: Query the deployed API**

Wait for the sandbox to redeploy, then run:
```bash
node -e 'const o=require("./amplify_outputs.json").data;fetch(o.url,{method:"POST",headers:{"content-type":"application/json","x-api-key":o.api_key},body:JSON.stringify({query:"{ getAirWindow(lat: 26.91, lon: 75.79, activity: RUN) { cellId stale fetchedAt best { start end peakAqi category verdict } advice hours { time aqi category } } }"})}).then(r=>r.json()).then(j=>console.log(JSON.stringify(j,null,1)))'
```
Expected: `cellId` `"26.8,75.6"`, 24 `hours`, an `advice` string. A second run shows the same `fetchedAt` (served from cache), and the DynamoDB console shows item `26.8,75.6`. With `lat: 95` the response has the error "That location doesn't look right".

- [x] **Step 7: Commit**

```bash
git add amplify package.json package-lock.json
git commit -m "Add getAirWindow query, Lambda and forecast cache"
```

### Task 6: refresh-cells scheduled Lambda

**Files:**
- Create: `amplify/functions/refresh-cells/resource.ts`, `amplify/functions/refresh-cells/handler.ts`
- Modify: `amplify/backend.ts`

**Interfaces:**
- Consumes: `table`, `backend` (Task 5); `fetchForecast` (Task 4); cache item shape (Task 5).

- [x] **Step 1: Resource and wiring**

`defineFunction({ name: 'refresh-cells', entry: './handler.ts', schedule: 'every 1h', timeoutSeconds: 60, resourceGroupName: 'data' })`. In `backend.ts`, add it to `defineBackend`, `table.grantReadWriteData(...)` and `addEnvironment('CACHE_TABLE', table.tableName)`.

- [x] **Step 2: Handler**

`Scan` with `FilterExpression: 'lastRequestedAt > :since AND fetchedAt < :old'` (`since = now − 24 h`, `old = now − 2 h`), following `LastEvaluatedKey`. For each item: rebuild the cell from `cellId` (`split(',')`), `fetchForecast`, `Put` back keeping `lastRequestedAt` and `expiresAt`. Catch per cell, `console.error` it and continue. Finish with `console.log('refreshed', ok, 'failed', failed)`.

- [x] **Step 3: Check it runs** (Done 19 Dec: refreshed 1 failed 0. Amplify schedules it with EventBridge Scheduler, `cron(0 */1 * * ? *)` UTC, not an EventBridge rule.)

Run: `npx tsc --noEmit -p amplify`, wait for the sandbox to redeploy. In the DynamoDB console set item `26.8,75.6`'s `fetchedAt` to `0`; in the Lambda console run `refresh-cells` with a test event.
Expected: the log shows `refreshed 1 failed 0`, the item's `fetchedAt` is now; the EventBridge rule is listed under the function's triggers.

- [x] **Step 4: Commit**

```bash
git add amplify
git commit -m "Add hourly refresh of recently used cells"
```

### Task 7: The answer on one screen

Before this task, run `ui-consistency:finding-patterns` against the spec's "Screens and UX" section (there is no existing UI to match).

**Files:**
- Create: `src/aqi.ts`, `src/components/ActivityPicker.tsx`, `src/components/BestWindowCard.tsx`, `src/components/HourlyStrip.tsx`, `src/components/Footer.tsx`
- Modify: `src/App.tsx`, `src/index.css`
- Delete: `src/App.css`, `src/assets/react.svg`, `public/vite.svg`

**Interfaces:**
- Consumes: `generateClient<Schema>()` and `client.queries.getAirWindow({ lat, lon, activity })`; `formatRange`, `formatHour`, `Category`, `Activity` from `amplify/shared/air.ts`.
- Produces: `src/aqi.ts` exports `CATEGORY_COLOURS: Record<Category, { bg: string; fg: string }>`. Defaults (commonly used CPCB colours, to be confirmed against a CPCB page as the spec asks): Good `#00B050`, Satisfactory `#92D050`, Moderate `#FFFF00`, Poor `#FF9900`, Very Poor `#FF0000`, Severe `#C00000`; `fg` white on red and maroon, near-black otherwise.

- [x] **Step 1: App and query**

`App.tsx` holds `activity` (default `WALK`), `place: { lat, lon, label } | null`, the result and `status`. On load, ask `navigator.geolocation`; on success the place is `{ ..., label: 'Your location' }`. Any change to activity or place reruns the query.

- [x] **Step 2: Components**

ActivityPicker: three toggle buttons ("Walk", "Run", "Kids & elderly"), `aria-pressed`. BestWindowCard: heading "Best time to walk" / "to run" / "to go out", range via `formatRange`, "{category} · AQI up to {peakAqi}", the verdict as icon plus text ("Good to go", "Take care", "Limit time outside"), the advice line, background from `CATEGORY_COLOURS`, and "Tomorrow" before the range when `best.start`'s date is later than `hours[0].time`'s; with `best` null, the advice line only. HourlyStrip: 24 divs, height `max(4%, aqi / 5 %)`, colour by category, outlined when `start <= time < end`, `aria-label` "{formatHour(time)}, AQI {aqi}, {category}", hour labels under every 6th bar. Footer: "India AQI (hourly PM estimate)", a `<details>` "What's this?" with one line saying it's an hourly estimate from PM2.5 and PM10 on CPCB's scale, not the official 24-hour AQI, and "Data: CAMS via Open-Meteo · Places: GeoNames". Mobile-first CSS, one column, max width ~480 px.

- [x] **Step 3: Check**

Run: `npm run build` (expected: clean), then `npm run dev` with the sandbox up. In the in-app browser at 375×812 with location allowed: the card and 24 bars render; switching Walk → Run → Kids & elderly changes the window or the verdict; `read_page` shows the bar labels.

- [x] **Step 4: Commit**

```bash
git add -A src public
git commit -m "Add the one-screen answer: card, strip, presets"
```

### Task 8: City search, states and memory

**Files:**
- Create: `src/components/LocationBar.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: Task 7's `App` state and components.

- [x] **Step 1: LocationBar**

"Use my location" button and a search box. After 300 ms without typing and at least 2 characters, fetch `https://geocoding-api.open-meteo.com/v1/search?name={q}&count=5&language=en&format=json&countryCode=IN`; if `results` is missing or empty, fetch again without `countryCode`. Show up to 5 as "{name}, {admin1}, {country}"; picking one sets the place with label "{name} area". When geolocation is denied or unavailable, focus the search box.

- [x] **Step 2: States**

Loading: grey card and strip placeholders. Error: one sentence and a Retry button; show "That location doesn't look right" when the error message says so, otherwise the `UNAVAILABLE` text. Always show "{label} · updated {N} min ago" (hours once N ≥ 60) from `fetchedAt`.

- [x] **Step 3: Memory**

`localStorage` key `caw:v1` holds `{ activity, place }`, read and written inside `try/catch`. A saved place is used on load instead of asking for location.

- [x] **Step 4: Check**

In the in-app browser: deny location and the search box gets focus; "Jaipur" lists suggestions and picking one shows a result; "London" still finds results; a reload keeps place and preset; with the network offline, the error and Retry appear and Retry recovers once back online.

- [x] **Step 5: Commit**

```bash
git add src
git commit -m "Add city search, loading/error/stale states and memory"
```

### Task 9: Deploy to Amplify Hosting

- [x] **Step 1: Ask Arnav**, then create the public repo and push: `gh repo create clear-air-window --public --source . --push`. (Done 19 Dec: Arnav created `ARSOULGOD/Clean-Air-Window`; `main` pushed at 90af29b.)
- [x] **Step 2 (Arnav):** In the Amplify console (`ap-south-1`): Create new app → GitHub → authorise → repo `clear-air-window`, branch `main` → deploy. The template's `amplify.yml` runs `npx ampx pipeline-deploy`.
- [x] **Step 3: Check:** the live URL works on a phone (location, preset switch, search). The console shows Amplify, AppSync, both Lambdas, the DynamoDB table and the EventBridge rule, ready for the video.

### Task 10: README writeup and submission

**Files:**
- Modify: `README.md` (replace the template's)

- [x] **Step 1:** Write the README: the problem, how it works (the spec's architecture diagram), where AWS fits (one line per service), AI tools used (Arnav fills in the specifics), credits (Open-Meteo, CAMS, GeoNames; CPCB breakpoints), how to run locally.
- [x] **Step 2:** Commit, ask Arnav, push.
- [x] **Step 3 (Arnav):** Video under 3:00 following the spec's outline, YouTube unlisted, link opened in a signed-out browser; submit through the WinterHacks form.
- [x] **Check:** every box of the spec's submission checklist is ticked.

Out of scope unless everything above is done by Sun 12:00: the Bedrock tip (spec's stretch goal).
