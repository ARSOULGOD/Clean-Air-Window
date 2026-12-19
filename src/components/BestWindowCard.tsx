import { formatRange } from '../../amplify/shared/air';
import type { Activity, Category } from '../../amplify/shared/air';
import { CATEGORY_COLOURS } from '../aqi';

export interface Best {
  start: string;
  end: string;
  peakAqi: number;
  category: Category;
  verdict: 'GO' | 'TAKE_CARE' | 'LIMIT_TIME';
}

const TITLE: Record<Activity, string> = { WALK: 'Best time to walk', RUN: 'Best time to run', SENSITIVE: 'Best time to go out' };
const VERDICT = {
  GO: { icon: 'M5 12.5l4.5 4.5L19 7.5', text: 'Good to go' },
  TAKE_CARE: { icon: 'M12 3.5L2.8 19.5h18.4L12 3.5ZM12 10v4M12 17v.5', text: 'Take care' },
  LIMIT_TIME: { icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18ZM12 7v5l3 2', text: 'Limit time outside' },
};

export function BestWindowCard(
  { activity, best, advice, tomorrow }: { activity: Activity; best: Best | null; advice: string; tomorrow: boolean },
) {
  return (
    <div className="answer">
      <h1>{TITLE[activity]}</h1>
      {best && (
        <>
          {tomorrow && <p className="when">Tomorrow</p>}
          <p className="range">{formatRange(best.start, best.end)}</p>
          <p className="facts">
            <span><span className="swatch" style={{ background: CATEGORY_COLOURS[best.category] }} aria-hidden="true" />{best.category}, AQI up to {best.peakAqi}</span>
            <span className={`verdict-${best.verdict}`}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={VERDICT[best.verdict].icon} /></svg>
              {VERDICT[best.verdict].text}
            </span>
          </p>
        </>
      )}
      <p className="advice">{advice}</p>
    </div>
  );
}
