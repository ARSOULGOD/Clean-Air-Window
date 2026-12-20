# Clear Air Window — design doc

Dec 19, 2026 · @Arnav Rinawa

## Intent and goals

Clear Air Window tells anyone, anywhere, the cleanest hour in the next 24 hours to step outside, based on the local air-quality forecast and the activity they plan. It targets North India’s winter smog season and is built solo for WeMakeDevs WinterHacks (theme: helping people through winter). Submissions close Sun 20 Dec 2026, 23:59 IST.

**Goals**

- One question answered in under 5 seconds: “When should I go out today?” for the user’s location.
- Air quality shown on India’s AQI scale (CPCB categories and colours), estimated from PM2.5 and PM10.
- Three activity presets that change the answer: Walk / errands, Run / exercise, Kids, elderly & asthma.
- AWS visibly carries the work: Amplify, AppSync, Lambda, DynamoDB, EventBridge schedule.
- Deployed on a public URL, plus a public repo, a demo video under 3 minutes and a writeup.

**Non-goals**

- User accounts, saved places, push/SMS/email alerts (SMS to India needs TRAI DLT registration; not possible by Sunday).
- Neighbourhood-level accuracy: the forecast model works on \~45 km grid squares.
- Official CPCB AQI: ours is an hourly estimate from PM only, labelled as such.
- Native mobile app.

**Anti-goals (a failure even if it works)**

- A dashboard of numbers without a clear answer at the top.
- Health advice that sounds medical or certain; advice stays general and cites the CPCB categories.
- Five half-finished features. One working flow beats breadth (the judges say so).

**Constraints**

- Solo builder, TypeScript, \~32 working hours from Sat 19 Dec 13:30 IST.
- Repo history must start after the event opened (17 Dec, 08:00 IST); everything is new code on a starter template.
- Free data only: Open-Meteo is free for non-commercial use and requires attribution to CAMS and Open-Meteo (and GeoNames for geocoding).
- New AWS account on the free plan with $100 credits (seen 19 Dec); stay inside them.

## Approaches

Picked: **A, Amplify Gen 2 end to end, with a Lambda behind an AppSync custom query and a DynamoDB forecast cache.** Chosen by Arnav on 19 Dec.

| Approach | How it works | Trade-off | Verdict |
| --- | --- | --- | --- |
| A. Amplify Gen 2 + Lambda behind the API | React (Vite) on Amplify Hosting calls an AppSync custom query; a Lambda snaps the location to the forecast grid, reads or fills a DynamoDB cache, computes India AQI and the best window; an hourly scheduled Lambda keeps recently used grid cells fresh | Every AWS piece is visible in the demo, one TypeScript codebase, one deploy; costs one schema file and the Amplify sandbox learning curve | **Picked** |
| B. Next.js on Amplify Hosting with server routes | API routes call Open-Meteo and DynamoDB | Familiar, but the Lambda is hidden inside SSR compute, so “Built on AWS” is harder to show; caching and scheduling still wired by hand | Rejected |
| C. Browser-only | The page calls Open-Meteo directly; AWS only hosts | Fastest, but scores poorly on “Built on AWS”, one of five judging criteria | Rejected |

## Architecture

```text
Browser (React+Vite, Amplify Hosting) --GraphQL--> AWS AppSync (getAirWindow, API key)
   |                                                   |
   | city search                                       v
   v                                        Lambda get-air-window --miss--> Open-Meteo (CAMS, external)
Open-Meteo geocoding (external)                    ^  read/write                    ^
                                                   v                                |
                                          DynamoDB ForecastCache (TTL)              |
                                                   ^  read/write                    |
                                                   v                                |
EventBridge (every 1h) ---------------> Lambda refresh-cells ---------refetch-------+
```

A request goes browser → AppSync → `get-air-window`, which serves from DynamoDB and calls Open-Meteo only when the cell’s forecast is missing or older than 3 hours. Separately, EventBridge runs `refresh-cells` every hour to refetch cells used in the last 24 hours, so most requests hit a warm cache. City search goes from the browser straight to Open-Meteo’s geocoding API.

## Tech stack and key decisions

Everything is TypeScript in one repo, started from the Amplify Gen 2 React + Vite starter template and deployed by Amplify Hosting from GitHub. Region: ap-south-1 (Mumbai), closest to the users.

| Decision | Choice | Rejected alternative | Why |
| --- | --- | --- | --- |
| Framework | Amplify Gen 2 (`npx ampx sandbox` for dev, Git-connected deploy) | Amplify Gen 3; plain CDK or SAM | Gen 2 is well documented and fits a 32-hour build. AWS docs now point new apps to Gen 3, which is untested by us. CDK/SAM means more wiring |
| Frontend | React + Vite + TypeScript, plain CSS, no UI or chart library | Next.js; a component library; a chart library | One screen. The hourly strip is 24 coloured divs. Fewer dependencies, less to debug |
| API | AppSync custom query `getAirWindow`, public API key auth | API Gateway + Lambda function URL; Cognito sign-in | Idiomatic Gen 2 path, typed client for free. No accounts in scope |
| Compute | Two Node.js Lambdas: `get-air-window` (request path), `refresh-cells` (every hour) | One Lambda doing both; client-side compute | Request path stays fast; the schedule shows EventBridge and keeps popular cells warm |
| Storage | One DynamoDB table `ForecastCache` (on-demand billing, TTL), defined with CDK in `amplify/backend.ts` | An Amplify Data model; no cache | Raw table gets TTL in one line and plain SDK access; Data models need TTL overrides and a data client in the Lambda |
| Forecast data | Open-Meteo air-quality API (no key, global CAMS model) | OpenWeather (needs key, own 1–5 scale, 4 days) | Free, no key, hourly PM2.5 and PM10 up to 7 days |
| Place search | Open-Meteo geocoding API, called from the browser | Google Places; Amazon Location Service | No key, returns lat/lon for Indian cities. Browser geolocation is the primary path |
| AQI scale | India NAQI (CPCB 2014) computed from hourly PM2.5 and PM10 | US AQI from Open-Meteo | Indian users read CPCB categories; a local touch for judges |
| Location granularity | Snap to a 0.4° grid (matches the \~45 km global CAMS grid) | Exact coordinates | The model can’t tell neighbours apart; snapping lets nearby users share one cached forecast |
| Alerts | None in v1 | SMS (needs TRAI DLT registration), email | Out of reach or low value by Sunday |
| Tests | Vitest unit tests for the AQI and best-window functions only | No tests; end-to-end tests | The maths is where a silent bug would mislead users |
| Stretch | Amazon Bedrock one-line plain-language tip, only after the core is deployed | Bedrock in the core path | Model access on a new account can take time; core must not depend on it |

## Data source and India AQI

Each hour’s AQI is the higher of the PM2.5 and PM10 sub-indices on CPCB’s National AQI breakpoints, computed from Open-Meteo’s hourly forecast for the user’s grid cell.

**Forecast request** (one per grid cell):

`GET https://air-quality-api.open-meteo.com/v1/air-quality?latitude={cellLat}&longitude={cellLon}&hourly=pm2_5,pm10&forecast_days=2&timezone=auto`

- No API key. Free for non-commercial use; the footer must credit CAMS and Open-Meteo.
- For India the data comes from the global CAMS forecast: \~45 km grid, 3-hourly, updated every 12 hours. Open-Meteo returns hourly values; treat in-between hours as interpolated.
- `timezone=auto` returns local times plus `utc_offset_seconds`, so “next 24 hours” is computed in the user’s local time.

**Grid snap.** `cell = round(x / 0.4) * 0.4` for latitude and longitude, printed to 1 decimal. The cell id is `"{lat},{lon}"`, e.g. `26.8,75.6` for Jaipur.

**Breakpoints** (CPCB National AQI, 2014; concentrations in µg/m³):

| Category | AQI range | PM2.5 | PM10 | Colour |
| --- | --- | --- | --- | --- |
| Good | 0–50 | 0–30 | 0–50 | Dark green |
| Satisfactory | 51–100 | 31–60 | 51–100 | Light green |
| Moderate | 101–200 | 61–90 | 101–250 | Yellow |
| Poor | 201–300 | 91–120 | 251–350 | Orange |
| Very Poor | 301–400 | 121–250 | 351–430 | Red |
| Severe | 401–500 | above 250 | above 430 | Maroon |

**Sub-index.** Linear interpolation inside the band, with each band starting where the previous one ends (CPCB’s own worked example: PM2.5 of 150 gives 300 + (150 − 120) × 100 / 130 = 323):

```latex
I = I_{lo} + \frac{(C - C_{lo})(I_{hi} - I_{lo})}{C_{hi} - C_{lo}}, \qquad \text{AQI} = \max(I_{PM2.5},\ I_{PM10})
```

As arrays: PM2.5 `[0, 30, 60, 90, 120, 250, 380]`, PM10 `[0, 50, 100, 250, 350, 430, 510]`, index `[0, 50, 100, 200, 300, 400, 500]`. Values above the last breakpoint cap at 500. The Severe upper bounds (380 and 510) are our assumption so the scale has an end; CPCB lists Severe as open-ended.

**Honest labelling.** Official AQI uses 24-hour averages and at least three pollutants. Ours uses hourly PM values only, so the UI calls it “India AQI (hourly PM estimate)” with a one-line explainer.

## Activity presets and the best window

The app always shows the cleanest window available in the next 24 hours, even on Delhi’s worst days. The preset sets how strong the warning is, never whether a window appears. People still have to go out; the job is the best of the worst, said honestly.

**Algorithm** (pure function `bestWindow(hours, preset, now)`):

1. Keep hours from now (rounded down) to now + 24 h whose local hour is inside the preset’s allowed range.
2. Pick the hour with the lowest AQI; ties go to the earliest.
3. Widen it to neighbouring allowed hours that are near-best: AQI at most max(best × 1.10, best + 20). Cap the window at 4 hours.
4. Compare with the area’s own day: `cleanerThanAvgPct = round((dayAvg − windowPeak) / dayAvg × 100)`, where `dayAvg` is the mean AQI of the allowed hours. Also return the worst allowed hour, to avoid; the advice names it only when it falls outside the window (on a flat day, such as AQI capped at 500 every hour, the worst hour is inside the window).
5. Set the verdict from the window’s peak AQI and the preset’s limits (table below).
6. Return `{ start, end, peakAqi, category, verdict, cleanerThanAvgPct, worstTime }`.

| Preset | Allowed hours (local) | Go, no warning | Take care | Limit time outside |
| --- | --- | --- | --- | --- |
| Walk / errands | 06:00–22:00 | AQI ≤ 200 | 201–400 | above 400 |
| Run / exercise | 05:00–21:00 | AQI ≤ 100 | 101–300 | above 300 |
| Kids, elderly & asthma | 07:00–20:00 | AQI ≤ 50 | 51–200 | above 200 |

The Go limits follow CPCB’s health notes: Moderate still suits healthy adults on a short walk, exercise raises the dose, and even Satisfactory can bother sensitive people.

**Advice line** (fixed templates per preset and verdict; no medical claims):

- Go: “Best time for a run: 6–9 AM (Satisfactory).”
- Take care: “Best time today: 2–4 PM (Poor, AQI up to 285), 27% cleaner than today’s average here. Keep it short; a well-fitted N95 mask helps.” For Run: “swap for a brisk walk or keep it under 30 minutes.” For Kids, elderly & asthma: “keep outdoor time short and away from busy roads.”
- Limit time outside: “Air is Severe all day. If you must go out, go 2–3 PM with an N95 mask and keep it brief. Avoid 9 PM, the worst hour.”
- When the window starts tomorrow (checking late at night), the copy says “tomorrow” instead of “today” and the card shows “Tomorrow”.

The card’s colour follows the CPCB category; the warning text and an icon carry the verdict, so it doesn’t rely on colour alone. Figures in the examples are illustrative.

## API, data model and repo layout

One query in, one answer out: the browser sends a location and a preset, and gets back 24 hours of India AQI plus the best window.

**AppSync schema** (`amplify/data/resource.ts`):

```ts
Activity: a.enum(['WALK', 'RUN', 'SENSITIVE']),
Verdict: a.enum(['GO', 'TAKE_CARE', 'LIMIT_TIME']),
Hour: a.customType({ time: a.string().required(), pm25: a.float(), pm10: a.float(),
  aqi: a.integer().required(), category: a.string().required() }),
Window: a.customType({ start: a.string().required(), end: a.string().required(),
  peakAqi: a.integer().required(), category: a.string().required(),
  verdict: a.ref('Verdict').required(), cleanerThanAvgPct: a.integer().required(),
  worstTime: a.string().required() }),
AirWindow: a.customType({ cellId: a.string().required(), timezone: a.string().required(),
  fetchedAt: a.string().required(), stale: a.boolean().required(),
  hours: a.ref('Hour').array().required(), best: a.ref('Window'), advice: a.string().required() }),
getAirWindow: a.query()
  .arguments({ lat: a.float().required(), lon: a.float().required(), activity: a.ref('Activity').required() })
  .returns(a.ref('AirWindow'))
  .authorization(allow => [allow.publicApiKey()])
  .handler(a.handler.function(getAirWindow)),
```

Auth mode: API key (make the key outlive judging: `expiresInDays: 30`).

`best` is null when fewer than 6 allowed hours have data (see the edge cases); `advice` then says why.

**DynamoDB table `ForecastCache`** (CDK in `amplify/backend.ts`, on-demand billing):

| Attribute | Type | Meaning |
| --- | --- | --- |
| `cellId` (partition key) | string | Grid cell, e.g. `26.8,75.6` |
| `timezone` | string | From Open-Meteo, e.g. `Asia/Kolkata` |
| `hours` | list of maps | `{ time, pm25, pm10, aqi }` for 48 hours, AQI precomputed |
| `fetchedAt` | number (epoch s) | When Open-Meteo was last called |
| `lastRequestedAt` | number (epoch s) | Last user request; drives the refresh job |
| `expiresAt` | number (epoch s), TTL | `lastRequestedAt` + 3 days, so unused cells clean themselves up |

**Lambda behaviour**

- `get-air-window`: validate input → snap to cell → `GetItem` → if missing or `fetchedAt` older than 3 h, fetch Open-Meteo and `PutItem` → update `lastRequestedAt` → compute `best` and `advice` for the preset → return. Timeout 10 s, memory 256 MB.
- `refresh-cells`: schedule `every 1h` → `Scan` for cells requested in the last 24 h with `fetchedAt` older than 2 h → refetch each and write back. Timeout 60 s.
- Both import the same pure module, so the maths lives in one place.

**Repo layout**

```text
amplify/
  backend.ts                       # ForecastCache table, TTL, grants, CACHE_TABLE env var
  data/resource.ts                 # schema above
  functions/get-air-window/        # resource.ts + handler.ts
  functions/refresh-cells/         # resource.ts (schedule) + handler.ts
  shared/air.ts                    # snapCell, fetchForecast, indianAqi, bestWindow, adviceFor
  shared/air.test.ts               # Vitest
src/
  App.tsx                          # one screen
  components/                      # LocationBar, ActivityPicker, BestWindowCard, HourlyStrip, Footer
  aqi.ts                           # category colours and labels for the UI
README.md                          # doubles as the writeup
```

## Screens and UX

One mobile-first screen; the answer sits at the top and everything else explains it.

```text
+--------------------------------------------+
| Clear Air Window                           |
| [ Use my location ]  [ Search a city...  ] |
| Jaipur area · updated 40 min ago           |
|                                            |
| ( Walk )  ( Run )  ( Kids & elderly )      |
|                                            |
|  BEST TIME TO RUN                          |
|  6 – 9 AM                                  |
|  Satisfactory · AQI up to 92               |
|  "Best time for a run: 6-9 AM."            |
|                                            |
|  Next 24 hours                             |
|  |||||||||||||||||||||||||  (24 coloured   |
|  6a    12p    6p    12a     bars, window   |
|                              outlined)     |
|                                            |
|  India AQI (hourly PM estimate) - what's   |
|  this?  Data: CAMS via Open-Meteo, GeoNames|
+--------------------------------------------+
```

- **First load:** ask for browser location. Denied or unavailable → focus the city search; nothing breaks.
- **City search:** Open-Meteo geocoding, India first (`countryCode=IN`), up to 5 suggestions; picking one runs the query.
- **Preset switch:** re-runs the query; the cached cell makes it near-instant, so the window visibly jumps. This is the demo’s key moment.
- **Hourly strip:** 24 bars coloured by CPCB category, bar height by AQI, window hours outlined; each bar has a text label for screen readers (“7 AM, AQI 142, Moderate”).
- **Colour is never the only signal:** category names are always printed next to colours.
- **States:** loading skeleton; stale data shows “updated 5 h ago”; errors show one sentence and a Retry button.
- Last preset and place remembered in `localStorage` (wrapped in try/catch).

## Errors, edge cases and security

The rule: never show a wrong answer confidently. Serve stale data with its age, or say clearly that there is no data.

| Case | Behaviour |
| --- | --- |
| `lat`/`lon` missing, not numbers, or outside ±90 / ±180 | Lambda throws a validation error before any fetch; UI shows “That location doesn’t look right” |
| Open-Meteo down, slow (over 5 s) or returns non-200 | Serve the cached item with `stale: true` if one exists; otherwise error “Air-quality data is unavailable right now, try again in a minute” |
| Forecast has missing (null) PM values for some hours | Drop those hours; if fewer than 6 allowed hours remain, return no window and say why |
| Location outside India | Works the same; label still reads “India AQI scale” so it isn’t mistaken for local official data |
| Late night, no allowed hours left today | Search covers tomorrow’s allowed hours (the 24-hour range already includes them) |
| Geolocation denied | City search only |
| Refresh job hits an error for one cell | Log it and continue with the next cell; one bad cell never stops the run |

**Security and cost**

- The public API key only allows `getAirWindow`; there is no write path from the browser and no user data stored.
- Lambda IAM is limited to read/write on `ForecastCache` (CDK `grantReadWriteData`).
- Caching per \~45 km cell keeps Open-Meteo calls low (Open-Meteo’s responses report a limit of 600 calls a minute; still don’t fetch per request).
- Everything is on-demand billing; expected cost during the hackathon is well inside the credits.

## Build schedule, demo and submission

Target: submit by Sun 20 Dec, 21:00 IST, leaving three hours of buffer before the form closes at midnight. Backend first, so the product works end to end before anything is polished.

**Saturday 19 Dec**

- [ ] 13:30–14:30 · AWS account and credits, student verification, repo from the Amplify React + Vite template, `npx ampx sandbox` running in ap-south-1
- [ ] 14:30–17:30 · `shared/air.ts` (snapCell, indianAqi, bestWindow, adviceFor) with Vitest tests; `ForecastCache` table; `get-air-window` Lambda and schema
- [ ] 17:30–19:00 · `refresh-cells` scheduled Lambda; check the end-to-end query from the AppSync console
- [ ] 20:00–24:00 · Frontend: LocationBar, ActivityPicker, BestWindowCard, HourlyStrip; first deploy to Amplify Hosting from GitHub

**Sunday 20 Dec**

- [ ] 09:00–12:00 · Error and stale states, mobile layout, accessibility labels, footer attribution
- [ ] 12:00–14:00 · Buffer; stretch goal (Bedrock tip) only if everything above is done
- [ ] 14:00–17:00 · Record and edit the demo video; upload to YouTube as unlisted; open the link in a signed-out browser
- [ ] 17:00–19:00 · README writeup: problem, build, where AWS fits, AI tools used; architecture image
- [ ] 19:00–21:00 · Submit through the WinterHacks form; final checks

**Demo video (under 3:00)**

1. 0:00–0:20 · The problem: winter smog in North India; “when is it safe to go out?”
2. 0:20–1:30 · The app: use my location, see the best window, switch Walk → Run → Kids and watch the window change; search another city
3. 1:30–2:30 · AWS on screen: Amplify console, AppSync query, Lambda logs, DynamoDB cache items, the EventBridge schedule
4. 2:30–3:00 · Impact and what’s next (alerts, more pollutants)

**Submission checklist**

- [x] Repo is public; first commit is after 17 Dec 08:00 IST
- [x] Live URL works on a phone
- [x] Video is public or unlisted, under 3:00, shows AWS in use
- [x] Writeup lists AI tools used and credits Open-Meteo, CAMS and GeoNames
- [x] Student verification done

## Calls made, risks and open items

Arnav decided: approach A, TypeScript, any location, solo build. Everything below was Claude’s call and can be changed.

**Calls made for the build**

- Always show a best window; three presets with Go / Take care / Limit time limits (Walk 200/400, Run 100/300, Kids 50/200), near-best widening of 10% or 20 AQI, 4-hour cap.
- 0.4° grid snap; 3-hour freshness on request, 2-hour refresh in the job, 3-day TTL.
- Severe upper bounds of 380 (PM2.5) and 510 (PM10) so the index caps at 500.
- No alerts, no accounts, no chart library; Bedrock only as a stretch goal.
- Region ap-south-1.

**Risks and how they’re handled**

| Risk | Mitigation |
| --- | --- |
| \~45 km forecast grid misses local hot spots | Say “area forecast” in the UI; never claim street-level accuracy |
| Hourly estimate differs from CPCB’s official 24-hour AQI | Label it “hourly PM estimate” with an explainer |
| CDK reports a circular dependency between the data stack and the cache table | Create the table in the Lambda’s own stack (`Stack.of(lambda)`) or give both functions `resourceGroupName: 'data'` |
| Browser calls to Open-Meteo geocoding blocked by CORS | Checked 19 Dec: geocoding and air-quality APIs both send `Access-Control-Allow-Origin: *`. No fallback needed |
| Amplify sandbox first deploy is slow or fails on a new account | Start it in the first hour, while writing the pure functions |
| Open-Meteo rate limit (responses report 600 calls a minute, seen 19 Dec) | Cache per cell; the refresh job only touches cells used in the last 24 h |

**Open items for the builder**

- Confirmed 19 Dec: Open-Meteo’s `time` strings arrive as local ISO without offset (e.g. `2026-12-19T00:00`, 48 hours from local midnight) with `utc_offset_seconds` (19800 for India). Carry the offset in the cache so “now” is computed in local time.
- Pick the exact CPCB category colours for the UI from a CPCB source when building `src/aqi.ts`.

**Sources**

- [WinterHacks event page](https://www.wemakedevs.org/aws/winter) and [Bharat Builds Tour rules](https://www.wemakedevs.org/aws/rules)
- [Open-Meteo air-quality API](https://open-meteo.com/en/docs/air-quality-api) and [geocoding API](https://open-meteo.com/en/docs/geocoding-api)
- [Amplify Gen 2: custom queries with a function handler](https://docs.amplify.aws/vue/build-a-backend/data/custom-business-logic) and [scheduling functions](https://docs.amplify.aws/vue/build-a-backend/functions/scheduling-functions/)
- [CPCB National AQI breakpoints (IES Arthapedia)](https://ies.gov.in/arthapedia/concept/national-air-quality-index)
- [AWS: sending SMS to India requires DLT registration](https://docs.aws.amazon.com/sms-voice/latest/userguide/registrations-sms-senderid-india.html)
