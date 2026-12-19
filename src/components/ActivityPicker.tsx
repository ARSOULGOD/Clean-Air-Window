import type { Activity } from '../../amplify/shared/air';

const OPTIONS: { value: Activity; label: string }[] = [
  { value: 'WALK', label: 'Walk' },
  { value: 'RUN', label: 'Run' },
  { value: 'SENSITIVE', label: 'Kids & elderly' },
];

export function ActivityPicker({ activity, onChange }: { activity: Activity; onChange: (a: Activity) => void }) {
  return (
    <div role="group" aria-label="Activity" className="picker">
      {OPTIONS.map((o) => (
        <button key={o.value} type="button" className="pill" aria-pressed={activity === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
