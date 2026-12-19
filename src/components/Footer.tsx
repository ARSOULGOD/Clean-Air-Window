export function Footer() {
  return (
    <footer>
      <p>India AQI (hourly PM estimate)</p>
      <details>
        <summary>What's this?</summary>
        <p>An hourly estimate from PM2.5 and PM10 on CPCB's scale, not the official 24-hour AQI.</p>
      </details>
      <p>Data: CAMS via Open-Meteo · Places: GeoNames</p>
    </footer>
  );
}
