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
  { inputRef, onPick, onUseLocation, finding }:
  { inputRef: RefObject<HTMLInputElement>; onPick: (p: Place) => void; onUseLocation: () => void; finding: boolean },
) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<Suggestion[]>([]);
  const [note, setNote] = useState('');
  const latest = useRef(0);
  const name = q.trim();

  useEffect(() => {
    const id = ++latest.current; // a response for an older query is ignored
    if (name.length < 2) return;
    const t = setTimeout(async () => {
      try {
        let found = await search(name, true);
        if (found.length === 0) found = await search(name, false);
        if (id !== latest.current) return;
        setNote(found.length === 0 ? 'No places found.' : '');
        setItems(found.slice(0, 5).map((g) => ({
          id: g.id,
          text: [g.name, g.admin1, g.country].filter(Boolean).join(', '),
          place: { lat: g.latitude, lon: g.longitude, label: `${g.name} area` },
        })));
      } catch {
        if (id === latest.current) { setItems([]); setNote('Search is unavailable right now.'); }
      }
    }, 300);
    return () => clearTimeout(t);
  }, [name]);

  const pick = (s: Suggestion) => {
    latest.current++;
    setItems([]);
    setQ('');
    setNote('');
    onPick(s.place);
  };

  return (
    <div className="location">
      <button type="button" className="pill" onClick={onUseLocation} aria-busy={finding}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
        <span className="label">{finding ? 'Finding you…' : 'Use my location'}</span>
      </button>
      <div className="search">
        <label htmlFor="city-search">Or search for a city</label>
        <input id="city-search" ref={inputRef} type="search" placeholder="Lucknow, Patna, Ludhiana" value={q} onChange={(e) => { setQ(e.target.value); setNote(''); if (e.target.value.trim().length < 2) setItems([]); }} autoComplete="off" />
        {note && <p className="note">{note}</p>}
        {name.length >= 2 && items.length > 0 && (
          <ul className="suggestions">
            {items.map((s) => <li key={s.id}><button type="button" onClick={() => pick(s)}>{s.text}</button></li>)}
          </ul>
        )}
      </div>
    </div>
  );
}
