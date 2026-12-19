import { formatHour } from '../../amplify/shared/air';
import type { Category } from '../../amplify/shared/air';
import { CATEGORY_COLOURS } from '../aqi';

export interface Hour { time: string; aqi: number; category: Category }

export function HourlyStrip(
  { hours, start, end, sel, onSelect }: { hours: Hour[]; start?: string; end?: string; sel: number; onSelect: (time: string) => void },
) {
  const top = Math.max(200, ...hours.map((h) => h.aqi)); // tallest bar fills the strip; colours carry the category
  return (
    <section className="hours" aria-labelledby="next-24">
      <div className="section-head">
        <h2 id="next-24">Next 24 hours</h2>
        <p>Tap an hour to see how thick the haze gets.</p>
      </div>
      <div className="strip">
        {hours.map((h, i) => {
          const inWindow = !!start && !!end && h.time >= start && h.time < end;
          return (
            <div key={h.time} className="col">
              <span className={i === sel ? 'dot on' : 'dot'} aria-hidden="true" />
              <button
                type="button"
                className={inWindow ? 'bar in-window' : 'bar'}
                aria-pressed={i === sel}
                aria-label={`${formatHour(h.time)}, AQI ${h.aqi}, ${h.category}${inWindow ? ', in your window' : ''}`}
                onClick={() => onSelect(h.time)}
                style={{ height: `calc((100% - 44px) * ${Math.max(0.06, h.aqi / top)})`, background: CATEGORY_COLOURS[h.category] }}
              />
              <span className={`tick${i === sel ? ' on' : i % 6 ? ' minor' : ''}`} aria-hidden="true">
                {i % 3 === 0 || i === sel ? formatHour(h.time) : ''}
              </span>
            </div>
          );
        })}
      </div>
      <ul className="legend">
        {(Object.keys(CATEGORY_COLOURS) as Category[]).filter((c) => hours.some((h) => h.category === c)).map((c) => (
          <li key={c}><span className="swatch" style={{ background: CATEGORY_COLOURS[c] }} aria-hidden="true" />{c}</li>
        ))}
        <li><span className="swatch window-key" aria-hidden="true" />Your window</li>
      </ul>
    </section>
  );
}
