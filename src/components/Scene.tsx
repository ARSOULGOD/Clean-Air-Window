import type { ReactNode } from 'react';
import { formatHour } from '../../amplify/shared/air';
import type { Hour } from './HourlyStrip';

// [sky, sun or moon, glow] for the selected hour's time of day
const PHASES = {
  night: ['#243142', '#E9EEF2', 'rgba(233,238,242,.35)'],
  dawn: ['#6E7F95', '#F0A23B', 'rgba(240,162,59,.55)'],
  day: ['#A9BCCB', '#FFE7B0', 'rgba(255,231,176,.7)'],
  dusk: ['#5E6884', '#E98A4C', 'rgba(233,138,76,.55)'],
};

export function Scene({ hours, sel, children }: { hours: Hour[]; sel: number; children: ReactNode }) {
  const h = hours[sel] as Hour | undefined;
  const hour = h ? Number(h.time.slice(11, 13)) : 6;
  const phase = hour >= 20 || hour < 5 ? 'night' : hour < 8 ? 'dawn' : hour < 17 ? 'day' : 'dusk';
  const [sky, sun, glow] = PHASES[phase];
  const fog = h ? Math.min(0.95, Math.max(0.08, h.aqi / 290)) : 0.7; // the haze is as thick as the hour's AQI
  const day = h && h.time.slice(0, 10) === hours[0].time.slice(0, 10) ? 'today' : 'tomorrow';
  return (
    <section className="scene" style={{ backgroundColor: sky }}>
      <div
        className="sun"
        aria-hidden="true"
        style={{ left: `${6 + (sel / Math.max(1, hours.length - 1)) * 88}%`, top: phase === 'day' ? '10%' : '20%', background: sun, boxShadow: `0 0 70px 24px ${glow}` }}
      />
      <svg className="skyline far" aria-hidden="true" viewBox="0 0 1200 200" preserveAspectRatio="xMidYMax slice">
        <path d="M0 200V96h40V70h22v26h58V58h16V40h20v18h16v38h80V80h24V64h40v16h26v20h66V52h10V24h6v28h10v48h70V84h48v16h62V74h18V58h26v16h18v26h72V66h30v34h64V88h22V70h34v18h20v12h86V80h16V62h28v18h152V200Z" />
      </svg>
      <div className="fog fog-back" aria-hidden="true" style={{ opacity: fog * 0.65 }} />
      <svg className="skyline near" aria-hidden="true" viewBox="0 0 1200 200" preserveAspectRatio="xMidYMax slice">
        <path d="M0 200V128h70v-24h26v24h54V92h18V78h28v14h18v36h48V64h10V30h6v34h10v64h72V98h22V82h32v16h20v30h58v-20c0-32 56-32 56 0v20h62V86h40v42h52v-28h14V84h24v16h14v28h76V70h8V36h4v34h8v58h62v-24h42v24h68V96h28V82h28v14h20v32h62v-16h40V200Z" />
      </svg>
      <div className="fog fog-mid" aria-hidden="true" style={{ opacity: fog * 0.85 }} />
      <div className="fog fog-front" aria-hidden="true" style={{ opacity: fog }} />
      {h && <p className="readout">{formatHour(h.time)} {day}: AQI {h.aqi}, {h.category}</p>}
      {children}
    </section>
  );
}
