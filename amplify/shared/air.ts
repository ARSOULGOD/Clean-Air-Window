export type Activity = 'WALK' | 'RUN' | 'SENSITIVE';
export type Category = 'Good' | 'Satisfactory' | 'Moderate' | 'Poor' | 'Very Poor' | 'Severe';
export interface Cell { lat: number; lon: number; id: string }

const PM25 = [0, 30, 60, 90, 120, 250, 380];
const PM10 = [0, 50, 100, 250, 350, 430, 510];
const INDEX = [0, 50, 100, 200, 300, 400, 500];

function subIndex(value: number, breaks: number[]): number {
  if (value >= breaks[breaks.length - 1]) return 500;
  let i = 1;
  while (value > breaks[i]) i++;
  const frac = (value - breaks[i - 1]) / (breaks[i] - breaks[i - 1]);
  return INDEX[i - 1] + frac * (INDEX[i] - INDEX[i - 1]);
}

export function indianAqi(pm25: number, pm10: number): number {
  return Math.round(Math.max(subIndex(pm25, PM25), subIndex(pm10, PM10)));
}

export function categoryOf(aqi: number): Category {
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Satisfactory';
  if (aqi <= 200) return 'Moderate';
  if (aqi <= 300) return 'Poor';
  if (aqi <= 400) return 'Very Poor';
  return 'Severe';
}

const snap = (x: number) => {
  const s = (Math.round(x / 0.4) * 0.4).toFixed(1);
  return s === '-0.0' ? '0.0' : s;
};

export function snapCell(lat: number, lon: number): Cell {
  const a = snap(lat);
  const b = snap(lon);
  return { lat: Number(a), lon: Number(b), id: `${a},${b}` };
}

export function validateLocation(lat: number, lon: number): void {
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) throw new Error("That location doesn't look right");
}
