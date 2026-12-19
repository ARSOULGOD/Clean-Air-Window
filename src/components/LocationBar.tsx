import { useEffect, useRef, useState, type RefObject } from 'react';

export type Place = { lat: number; lon: number; label: string };
type Suggestion = { id: number; text: string; place: Place };
type Geo = { id: number; name: string; latitude: number; longitude: number; admin1?: string; country?: string };

const search = async (name: string, india: boolean): Promise<Geo[]> => {
  const p = new URLSearchParams({ name, count: '5', language: 'en', format: 'json' });
  if (india) p.set('countryCode', 'IN');
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${p}`);
  if (!r.ok) throw new Error('geocoding failed');
  return (await r.json()).results ?? [];
};

export function LocationBar(
  { inputRef, onPick, onUseLocation }: { inputRef: RefObject<HTMLInputElement>; onPick: (p: Place) => void; onUseLocation: () => void },
) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<Suggestion[]>([]);
  const latest = useRef(0);
  const name = q.trim();

  useEffect(() => {
    if (name.length < 2) return;
    const id = ++latest.current; // a response for an older query is ignored
    const t = setTimeout(async () => {
      try {
        let found = await search(name, true);
        if (found.length === 0) found = await search(name, false);
        if (id !== latest.current) return;
        setItems(found.slice(0, 5).map((g) => ({
          id: g.id,
          text: [g.name, g.admin1, g.country].filter(Boolean).join(', '),
          place: { lat: g.latitude, lon: g.longitude, label: `${g.name} area` },
        })));
      } catch {
        if (id === latest.current) setItems([]);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [name]);

  const pick = (s: Suggestion) => {
    latest.current++;
    setItems([]);
    setQ('');
    onPick(s.place);
  };

  return (
    <div className="location">
      <button type="button" onClick={onUseLocation}>Use my location</button>
      <label htmlFor="city-search">Search for a city</label>
      <input id="city-search" ref={inputRef} type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
      {name.length >= 2 && items.length > 0 && (
        <ul className="suggestions">
          {items.map((s) => <li key={s.id}><button type="button" onClick={() => pick(s)}>{s.text}</button></li>)}
        </ul>
      )}
    </div>
  );
}
