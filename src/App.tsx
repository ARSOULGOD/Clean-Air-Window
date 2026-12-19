import { useEffect, useRef, useState } from 'react';
import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../amplify/data/resource';
import type { Activity } from '../amplify/shared/air';
import { ActivityPicker } from './components/ActivityPicker';
import { BestWindowCard, type Best } from './components/BestWindowCard';
import { HourlyStrip, type Hour } from './components/HourlyStrip';
import { Footer } from './components/Footer';

const client = generateClient<Schema>();

type Place = { lat: number; lon: number; label: string };
type AirWindow = NonNullable<Awaited<ReturnType<typeof client.queries.getAirWindow>>['data']>;

function App() {
  const [activity, setActivity] = useState<Activity>('WALK');
  const [place, setPlace] = useState<Place | null>(null);
  const [geoFailed, setGeoFailed] = useState(false);
  const [done, setDone] = useState<{ key: string; data?: AirWindow; error?: string } | null>(null);
  const latest = useRef(0);

  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (p) => setPlace({ lat: p.coords.latitude, lon: p.coords.longitude, label: 'Your location' }),
      () => setGeoFailed(true),
    );
  }, []);

  const key = place ? `${place.lat},${place.lon},${activity}` : '';

  useEffect(() => {
    if (!place) return;
    const id = ++latest.current; // ignore responses from superseded requests
    const finish = (r: { data?: AirWindow; error?: string }) => { if (id === latest.current) setDone({ key, ...r }); };
    client.queries.getAirWindow({ lat: place.lat, lon: place.lon, activity })
      .then(({ data, errors }) => finish(data ? { data } : { error: errors?.[0]?.message ?? 'Something went wrong' }))
      .catch((e) => finish({ error: e instanceof Error ? e.message : 'Something went wrong' }));
  }, [place, activity, key]);

  const current = done?.key === key ? done : null;
  const result = current?.data;
  const hours = (result?.hours ?? []).filter((h) => h != null) as Hour[];
  const best = (result?.best ?? null) as Best | null;
  const tomorrow = !!best && hours.length > 0 && best.start.slice(0, 10) > hours[0].time.slice(0, 10);

  return (
    <main>
      <header>
        <h1>Clear Air Window</h1>
      </header>
      <ActivityPicker activity={activity} onChange={setActivity} />
      {!place && geoFailed && <p>We need your location to find the cleanest hours.</p>}
      {place && !current && <p>Loading…</p>}
      {current?.error && <p>{current.error}</p>}
      {result && (
        <>
          <BestWindowCard activity={activity} best={best} advice={result.advice} tomorrow={tomorrow} />
          <HourlyStrip hours={hours.slice(0, 24)} start={best?.start} end={best?.end} />
        </>
      )}
      <Footer />
    </main>
  );
}

export default App;
