export function Footer() {
  return (
    <footer>
      <p>India AQI (hourly PM estimate)</p>
      <details>
        <summary>What's this?</summary>
        <p>An hourly estimate from PM2.5 and PM10 on CPCB's scale, not the official 24-hour AQI.</p>
      </details>
      <p>
        Data: <a href="https://atmosphere.copernicus.eu/">CAMS</a> via <a href="https://open-meteo.com/">Open-Meteo</a> · Places:{' '}
        <a href="https://www.geonames.org/">GeoNames</a>
      </p>
    </footer>
  );
}
