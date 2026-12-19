import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import type { Schema } from '../../data/resource';
import {
  adviceFor, bestWindow, categoryOf, fetchForecast, getForecast, localHourNow, next24h, snapCell,
  validateLocation, type Forecast,
} from '../../shared/air';

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));

export const handler: Schema['getAirWindow']['functionHandler'] = async (event) => {
  const { lat, lon, activity } = event.arguments;
  validateLocation(lat, lon);
  const cell = snapCell(lat, lon);
  const nowS = Math.floor(Date.now() / 1000);
  const TableName = process.env.CACHE_TABLE;

  const { Item } = await db.send(new GetCommand({ TableName, Key: { cellId: cell.id } }));
  const { forecast, stale } = await getForecast(
    Item as Forecast | undefined,
    () => fetchForecast(cell, nowS).catch((e) => { console.error('forecast fetch failed', cell.id, e); throw e; }),
    nowS,
  );
  const { timezone, utcOffsetSeconds, hours, fetchedAt } = forecast;
  await db.send(new PutCommand({
    TableName,
    Item: { cellId: cell.id, timezone, utcOffsetSeconds, hours, fetchedAt, lastRequestedAt: nowS, expiresAt: nowS + 3 * 86400 },
  }));

  const nowLocal = localHourNow(Date.now(), utcOffsetSeconds);
  const best = bestWindow(hours, activity, nowLocal);
  return {
    cellId: cell.id,
    timezone,
    fetchedAt: new Date(fetchedAt * 1000).toISOString(),
    stale,
    hours: next24h(hours, nowLocal).map((h) => ({ ...h, category: categoryOf(h.aqi) })),
    best,
    advice: adviceFor(best, activity, nowLocal),
  };
};
