import type { Category } from '../../amplify/shared/air';
import { CATEGORY_COLOURS } from '../aqi';

const STEPS = [
  ['We find your forecast point', 'Your spot goes to the nearest point on the forecast grid, about 45 km apart, so everyone nearby shares one forecast. A city on the line between two points, like Jaipur at 75.8°E, can get two different forecasts. The Today page shows which point you got.'],
  ['We read the air forecast', "The next 24 hours of PM2.5 and PM10 come from the CAMS model through Open-Meteo. Each square's forecast is kept for 3 hours."],
  ['Each hour gets an AQI', "Hourly PM levels go on CPCB's India AQI scale. It's an hourly estimate, not the official 24-hour AQI."],
  ['We pick your window', 'The cleanest 1 to 4 hours inside sensible hours for your activity: walks 6 AM to 10 PM, runs 5 AM to 9 PM, kids and elderly 7 AM to 8 PM.'],
];
const RANGES: Record<Category, string> = {
  Good: '0 to 50', Satisfactory: '51 to 100', Moderate: '101 to 200', Poor: '201 to 300', 'Very Poor': '301 to 400', Severe: '401 to 500',
};
const SERVICES = [
  ['AWS Amplify Hosting', 'Builds and serves this website from GitHub.'],
  ['AWS AppSync', 'The GraphQL API your browser asks for the best window.'],
  ['AWS Lambda', 'Works out the window for each place and activity.'],
  ['Amazon DynamoDB', "Stores each square's forecast so repeat questions are near-instant."],
  ['EventBridge Scheduler', 'Runs a second Lambda every hour to refresh squares people asked about.'],
];

export function HowItWorks() {
  return (
    <main className="how">
      <section>
        <h1>How the answer is made</h1>
        <ol className="steps">
          {STEPS.map(([title, text]) => <li key={title}><div><h3>{title}</h3><p>{text}</p></div></li>)}
        </ol>
      </section>
      <section>
        <h2>India AQI scale</h2>
        <p>CPCB's six categories. On the Today page every colour comes with its name.</p>
        <ul className="scale">
          {(Object.keys(RANGES) as Category[]).map((c) => (
            <li key={c}><span className="swatch" style={{ background: CATEGORY_COLOURS[c] }} aria-hidden="true" /><b>{c}</b><span>{RANGES[c]}</span></li>
          ))}
        </ul>
      </section>
      <section className="aws">
        <h2>Built on AWS</h2>
        <p>Every answer runs on these services in the Mumbai Region (ap-south-1).</p>
        <div className="services">
          {SERVICES.map(([name, text]) => <div key={name}><h3>{name}</h3><p>{text}</p></div>)}
        </div>
      </section>
    </main>
  );
}
