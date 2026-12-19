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
  GO: { icon: '✓', text: 'Good to go' },
  TAKE_CARE: { icon: '!', text: 'Take care' },
  LIMIT_TIME: { icon: '⏱', text: 'Limit time outside' },
};

export function BestWindowCard(
  { activity, best, advice, tomorrow }: { activity: Activity; best: Best | null; advice: string; tomorrow: boolean },
) {
  const colours = best ? CATEGORY_COLOURS[best.category] : undefined;
  return (
    <section className="card" style={colours && { background: colours.bg, color: colours.fg }}>
      <h2>{TITLE[activity]}</h2>
      {best && (
        <>
          <p className="range">{tomorrow && 'Tomorrow '}{formatRange(best.start, best.end)}</p>
          <p>{best.category} · AQI up to {best.peakAqi}</p>
          <p className="verdict"><span aria-hidden="true">{VERDICT[best.verdict].icon}</span> {VERDICT[best.verdict].text}</p>
        </>
      )}
      <p>{advice}</p>
    </section>
  );
}
