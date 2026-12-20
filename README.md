# Clear Air Window

**Kohra, the fog lifts.** Find the cleanest 1 to 4 hours in the next 24 to step outside, on India's AQI scale.

Built solo for WeMakeDevs x AWS WinterHacks (theme: helping people through winter).

- Live app: https://main.d1u22p13iomi1o.amplifyapp.com
- Demo video: https://youtube.com/shorts/LeUYuazZYzs

## The problem

Every winter, smog settles over North India. The air is not equally bad all day: it often clears for a few hours and then thickens again. People who walk, run, or take a child or an elderly parent outside need one answer: when should I go out today? AQI apps show a number for now, or a chart to decode. Clear Air Window gives the time.

## What it does

- Uses your location, or a city you search for.
- Gives the best window in the next 24 hours for what you plan: **Walk**, **Run**, or **Kids & elderly**. Each preset has its own hours (walks 6 AM to 10 PM, runs 5 AM to 9 PM, kids and elderly 7 AM to 8 PM) and its own limits for "Good to go", "Take care" and "Limit time outside".
- Shows every hour as a bar in CPCB colours. Tap an hour to see it in the fog scene above, where thicker fog means worse air.
- Says where the forecast comes from: your place, its coordinates, and the forecast grid point used.
- Keeps advice general, never medical, and names the CPCB category next to every colour.

## How it works

```text
Browser (React + Vite, Amplify Hosting) --GraphQL, API key--> AWS AppSync: getAirWindow(lat, lon, activity)
   |                                                              |
   | city search, place name                                      v
   v                                                    Lambda get-air-window --missing or 3 h old--> Open-Meteo air quality (CAMS)
Open-Meteo geocoding, BigDataCloud                                ^ |                                 ^
                                                                  | v                                 |
                                                     DynamoDB ForecastCache (TTL)                     |
                                                                  ^ |                                 |
                                                                  | v                                 |
EventBridge Scheduler (every hour) --------------------> Lambda refresh-cells ------ refetch ---------+
```

1. Your position goes to the nearest point on a 0.4° grid (about 45 km apart), the resolution of the CAMS forecast. Everyone near one point shares one forecast.
2. `get-air-window` serves that point's forecast from DynamoDB, and calls Open-Meteo only when it is missing or 3 hours old.
3. Each hour's AQI is the higher of the PM2.5 and PM10 sub-indices on CPCB's National AQI breakpoints (2014).
4. The best window is the cleanest hour in the preset's hours, widened while neighbouring hours stay within 10% or 20 AQI of it (whichever is larger), up to 4 hours.
5. Every hour, `refresh-cells` refetches grid points that someone asked about in the last 24 hours, so most requests hit a warm cache.

The AQI is labelled "India AQI (hourly PM estimate)": the official CPCB AQI uses 24-hour averages and more pollutants. A city on the line between two grid points, like Jaipur at 75.8°E, can get two different forecasts; the page shows which point you got.

## Where AWS fits

Everything runs in Mumbai (`ap-south-1`).

| Service | What it does here |
| --- | --- |
| AWS Amplify Hosting | Builds and serves the app from `main`; deploys the backend in the same build (`amplify.yml`) |
| AWS AppSync | GraphQL API with one query, `getAirWindow`, behind a public API key (no sign-in) |
| AWS Lambda | `get-air-window` answers requests; `refresh-cells` keeps the cache warm (Node.js 22) |
| Amazon DynamoDB | `ForecastCache`: one item per grid point, on-demand, expires through TTL after 3 days |
| Amazon EventBridge Scheduler | Runs `refresh-cells` every hour |

The backend is AWS Amplify Gen 2 (TypeScript, CDK underneath): see [`amplify/backend.ts`](amplify/backend.ts). The forecast, AQI and best-window logic lives in one module, [`amplify/shared/air.ts`](amplify/shared/air.ts), shared by both Lambdas and the frontend.

## AI tools used

- **Claude Code** (Anthropic, Claude Opus 5.5) as a pair programmer:
  - brainstormed the approach and wrote the [design doc](docs/clear-air-window-design.md) and the [step-by-step plan](docs/superpowers/plans/2026-12-19-clear-air-window.md);
  - wrote the backend, frontend and unit tests task by task;
  - drew three winter-themed UI mockups, then built the chosen one, "Kohra";
  - checked the app in a browser at desktop and phone sizes.

## Credits

- Air quality forecast: [CAMS](https://atmosphere.copernicus.eu/) (Copernicus Atmosphere Monitoring Service), served by [Open-Meteo](https://open-meteo.com/)
- City search: [Open-Meteo geocoding](https://open-meteo.com/en/docs/geocoding-api), using [GeoNames](https://www.geonames.org/)
- Place names for "Use my location": [BigDataCloud](https://www.bigdatacloud.com/) free reverse geocoding
- AQI breakpoints and colours: CPCB National Air Quality Index (2014)
- Fonts: Bricolage Grotesque and Atkinson Hyperlegible, from Google Fonts
- Started from the [Amplify Gen 2 React + Vite template](https://github.com/aws-samples/amplify-vite-react-template)

## Run it locally

You need Node.js 20.20 or later and an AWS profile on your machine.

```bash
npm ci
```

```bash
npx ampx sandbox --profile <your-aws-profile>
```

The sandbox deploys a personal copy of the backend to your AWS account and writes `amplify_outputs.json`. Leave it running and, in a second terminal:

```bash
npm run dev
```

```bash
npm test
```

## License

MIT No Attribution. See [LICENSE](LICENSE).
