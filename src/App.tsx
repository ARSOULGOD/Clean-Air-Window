import { useCallback, useEffect, useRef, useState } from 'react';
import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../amplify/data/resource';
import { UNAVAILABLE, type Activity } from '../amplify/shared/air';
import { ActivityPicker } from './components/ActivityPicker';
import { BestWindowCard, type Best } from './components/BestWindowCard';
import { HourlyStrip, type Hour } from './components/HourlyStrip';
import { Footer } from './components/Footer';
import { LocationBar, type Place } from './components/LocationBar';
import { Scene } from './components/Scene';
import { HowItWorks } from './components/HowItWorks';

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

type Loc = '' | 'finding' | 'blocked' | 'failed';
const LOC_MESSAGE: Record<Loc, string> = {
  '': '',
  finding: 'Finding your location…',
  blocked: 'Your browser blocked location for this site. Allow it from the icon next to the address, or search for a city instead.',
  failed: "Couldn't find your location. Search for a city instead.",
};
const pageOf = () => (window.location.hash === '#/how' ? 'how' : 'today');

function App() {
  const [saved] = useState(loadSaved);
  const [activity, setActivity] = useState<Activity>(saved.activity);
  const [place, setPlace] = useState<Place | null>(saved.place);
  const [attempt, setAttempt] = useState(0);
  const [done, setDone] = useState<{ key: string; place: Place; activity: Activity; data?: AirWindow; error?: string } | null>(null);
  const [page, setPage] = useState(pageOf);
  const [loc, setLoc] = useState<Loc>(() => (saved.place ? '' : navigator.geolocation ? 'finding' : 'failed'));
  const [picked, setPicked] = useState<string | null>(null); // an hour tapped in the strip, until place or activity changes
  const latest = useRef(0);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onHash = () => { setPage(pageOf()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const locate = useCallback(() => {
    if (!navigator.geolocation) return searchRef.current?.focus();
    navigator.geolocation.getCurrentPosition(
      (p) => { setLoc(''); setPicked(null); setPlace({ lat: p.coords.latitude, lon: p.coords.longitude, label: 'Your location' }); },
      (e) => { setLoc(e.code === e.PERMISSION_DENIED ? 'blocked' : 'failed'); searchRef.current?.focus(); },
      { timeout: 10000 },
    );
  }, []);

  useEffect(() => { if (!saved.place) locate(); }, [saved.place, locate]);

  const findMe = () => { setLoc(navigator.geolocation ? 'finding' : 'failed'); locate(); };
  const pickPlace = (p: Place) => { setLoc(''); setPicked(null); setPlace(p); };
  const pickActivity = (a: Activity) => { setPicked(null); setActivity(a); };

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
  const strip = hours.slice(0, 24);
  const selTime = picked ?? best?.start; // with nothing tapped, the scene shows the start of the window
  const sel = Math.max(0, strip.findIndex((h) => h.time === selTime));

  return (
    <div className="app">
      <header className="top">
        <a className="brand" href="#/">
          <svg width="34" height="34" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <rect x="4" y="3" width="24" height="26" rx="3" /><path d="M16 3v26M4 16h24" /><path d="M7 23c3-2 6 2 9 0s6 2 9 0" stroke="#6B7A88" />
          </svg>
          <span><span className="name">Clear Air Window</span><span className="tagline">Kohra, the fog lifts</span></span>
        </a>
        <nav aria-label="Pages">
          <a className="pill" href="#/" aria-current={page === 'today' ? 'page' : undefined}>Today</a>
          <a className="pill" href="#/how" aria-current={page === 'how' ? 'page' : undefined}>How it works</a>
        </nav>
      </header>
      {page === 'how' ? <HowItWorks /> : (
        <main>
          <section className="controls" aria-label="Place and activity">
            <LocationBar inputRef={searchRef} onPick={pickPlace} onUseLocation={findMe} finding={loc === 'finding'} />
            <ActivityPicker activity={activity} onChange={pickActivity} />
            <p className={`loc-msg${loc === 'finding' ? ' quiet' : ''}`} role="status">{LOC_MESSAGE[loc]}</p>
          </section>
          {!place && (
            <Scene hours={[]} sel={0}>
              <div className="answer"><p className="advice">Allow location or search for a city to see the cleanest time.</p></div>
            </Scene>
          )}
          <div className={loading && shown ? 'result dimmed' : 'result'} aria-busy={loading}>
            {loading && !shown && (
              <>
                <div className="skeleton scene-skeleton" aria-hidden="true" />
                <div className="skeleton strip-skeleton" aria-hidden="true" />
              </>
            )}
            {current?.error && (
              <div className="problem">
                <p role="alert">{current.error}</p>
                <button type="button" className="pill" onClick={() => { setDone(null); setAttempt((n) => n + 1); }}>Retry</button>
              </div>
            )}
            {result && shown && (
              <>
                <p className="place-line">{shown.place.label} · updated {ago(result.fetchedAt)}</p>
                <Scene hours={strip} sel={sel}>
                  <BestWindowCard activity={shown.activity} best={best} advice={result.advice} tomorrow={tomorrow} />
                </Scene>
                <HourlyStrip hours={strip} start={best?.start} end={best?.end} sel={sel} onSelect={setPicked} />
              </>
            )}
          </div>
        </main>
      )}
      <Footer />
    </div>
  );
}

export default App;
