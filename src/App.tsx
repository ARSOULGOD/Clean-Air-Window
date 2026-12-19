import { useCallback, useEffect, useRef, useState } from 'react';
import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../amplify/data/resource';
import { UNAVAILABLE, type Activity } from '../amplify/shared/air';
import { ActivityPicker } from './components/ActivityPicker';
import { BestWindowCard, type Best } from './components/BestWindowCard';
import { HourlyStrip, type Hour } from './components/HourlyStrip';
import { Footer } from './components/Footer';
import { LocationBar, type Place } from './components/LocationBar';

const client = generateClient<Schema>();

const STORE = 'caw:v1';
const ACTIVITIES: Activity[] = ['WALK', 'RUN', 'SENSITIVE'];

function loadSaved(): { activity: Activity; place: Place | null } {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? 'null');
    const p = s?.place;
    const ok = p && typeof p.lat === 'number' && typeof p.lon === 'number' && typeof p.label === 'string';
    return { activity: ACTIVITIES.includes(s?.activity) ? s.activity : 'WALK', place: ok ? p : null };
  } catch {
    return { activity: 'WALK', place: null };
  }
}

const messageOf = (e: unknown): string =>
  e instanceof Error ? e.message : (e as { errors?: { message?: string }[] } | null)?.errors?.[0]?.message ?? '';
const toError = (m: string) => (m.includes("That location doesn't look right") ? "That location doesn't look right" : UNAVAILABLE);

function ago(fetchedAt: string) {
  const n = Math.floor((Date.now() - Date.parse(fetchedAt)) / 60000);
  return n < 1 ? 'just now' : n < 60 ? `${n} min ago` : `${Math.floor(n / 60)} h ago`;
}
type AirWindow = NonNullable<Awaited<ReturnType<typeof client.queries.getAirWindow>>['data']>;

function App() {
  const [saved] = useState(loadSaved);
  const [activity, setActivity] = useState<Activity>(saved.activity);
  const [place, setPlace] = useState<Place | null>(saved.place);
  const [attempt, setAttempt] = useState(0);
  const [done, setDone] = useState<{ key: string; place: Place; activity: Activity; data?: AirWindow; error?: string } | null>(null);
  const latest = useRef(0);
  const searchRef = useRef<HTMLInputElement>(null);

  const locate = useCallback(() => {
    if (!navigator.geolocation) return searchRef.current?.focus();
    navigator.geolocation.getCurrentPosition(
      (p) => setPlace({ lat: p.coords.latitude, lon: p.coords.longitude, label: 'Your location' }),
      () => searchRef.current?.focus(),
      { timeout: 10000 },
    );
  }, []);

  useEffect(() => { if (!saved.place) locate(); }, [saved.place, locate]);

  useEffect(() => {
    try { localStorage.setItem(STORE, JSON.stringify({ activity, place })); } catch { /* storage unavailable */ }
  }, [activity, place]);

  const key = place ? `${place.lat},${place.lon},${activity}` : '';

  useEffect(() => {
    if (!place) return;
    const id = ++latest.current; // ignore responses from superseded requests
    const finish = (r: { data?: AirWindow; error?: string }) => { if (id === latest.current) setDone({ key, place, activity, ...r }); };
    client.queries.getAirWindow({ lat: place.lat, lon: place.lon, activity })
      .then(({ data, errors }) => finish(data ? { data } : { error: toError(messageOf({ errors })) }))
      .catch((e) => finish({ error: toError(messageOf(e)) }));
  }, [place, activity, key, attempt]);

  const current = done?.key === key ? done : null;
  const loading = !!place && !current;
  const shown = current ?? (loading && done?.data ? done : null); // keep the last result, dimmed, while a new request runs
  const result = shown?.data;
  const hours = (result?.hours ?? []).filter((h) => h != null) as Hour[];
  const best = (result?.best ?? null) as Best | null;
  const tomorrow = !!best && hours.length > 0 && best.start.slice(0, 10) > hours[0].time.slice(0, 10);

  return (
    <main>
      <header>
        <h1>Clear Air Window</h1>
      </header>
      <LocationBar inputRef={searchRef} onPick={setPlace} onUseLocation={locate} />
      <ActivityPicker activity={activity} onChange={setActivity} />
      {!place && <p>Allow location or search for a city to see the cleanest time.</p>}
      <div className={loading && shown ? 'result dimmed' : 'result'} aria-busy={loading}>
        {loading && !shown && (
          <>
            <div className="card skeleton" aria-hidden="true" />
            <div className="strip-skeleton skeleton" aria-hidden="true" />
          </>
        )}
        {current?.error && (
          <div>
            <p role="alert">{current.error}</p>
            <button type="button" onClick={() => { setDone(null); setAttempt((n) => n + 1); }}>Retry</button>
          </div>
        )}
        {result && shown && (
          <>
            <p>{shown.place.label} · updated {ago(result.fetchedAt)}</p>
            <BestWindowCard activity={shown.activity} best={best} advice={result.advice} tomorrow={tomorrow} />
            <HourlyStrip hours={hours.slice(0, 24)} start={best?.start} end={best?.end} />
          </>
        )}
      </div>
      <Footer />
    </main>
  );
}

export default App;
