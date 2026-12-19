import { formatHour } from '../../amplify/shared/air';
import type { Category } from '../../amplify/shared/air';
import { CATEGORY_COLOURS } from '../aqi';

export interface Hour { time: string; aqi: number; category: Category }

export function HourlyStrip({ hours, start, end }: { hours: Hour[]; start?: string; end?: string }) {
  return (
    <section>
      <h2>Next 24 hours</h2>
      <div className="strip">
        {hours.map((h, i) => (
          <div key={h.time} className="col">
            <div className="track">
              <div
                role="img"
                aria-label={`${formatHour(h.time)}, AQI ${h.aqi}, ${h.category}`}
                className={start && end && h.time >= start && h.time < end ? 'bar in-window' : 'bar'}
                style={{ height: `${Math.max(4, h.aqi / 5)}%`, background: CATEGORY_COLOURS[h.category].bg }}
              />
            </div>
            <span className="tick" aria-hidden="true">{i % 6 === 0 ? formatHour(h.time) : ''}</span>
          </div>
        ))}
      </div>
      <ul className="legend">
        {(Object.keys(CATEGORY_COLOURS) as Category[]).filter((c) => hours.some((h) => h.category === c)).map((c) => (
          <li key={c}><span className="swatch" style={{ background: CATEGORY_COLOURS[c].bg }} aria-hidden="true" />{c}</li>
        ))}
      </ul>
    </section>
  );
}
