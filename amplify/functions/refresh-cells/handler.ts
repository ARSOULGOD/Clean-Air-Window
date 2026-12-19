import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { fetchForecast } from '../../shared/air';

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));

export const handler = async () => {
  const TableName = process.env.CACHE_TABLE;
  const nowS = Math.floor(Date.now() / 1000);
  const values = { ':since': nowS - 24 * 3600, ':old': nowS - 2 * 3600 };
  let ok = 0;
  let failed = 0;
  let ExclusiveStartKey: Record<string, unknown> | undefined;

  do {
    const page = await db.send(new ScanCommand({
      TableName,
      FilterExpression: 'lastRequestedAt > :since AND fetchedAt < :old',
      ExpressionAttributeValues: values,
      ExclusiveStartKey,
    }));
    for (const item of page.Items ?? []) {
      const cellId = item.cellId as string;
      try {
        const [lat, lon] = cellId.split(',').map(Number);
        const { timezone, utcOffsetSeconds, hours, fetchedAt } = await fetchForecast({ lat, lon, id: cellId }, nowS);
        await db.send(new PutCommand({
          TableName,
          Item: { cellId, timezone, utcOffsetSeconds, hours, fetchedAt, lastRequestedAt: item.lastRequestedAt, expiresAt: item.expiresAt },
        }));
        ok++;
      } catch (e) {
        console.error('refresh failed', cellId, e);
        failed++;
      }
    }
    ExclusiveStartKey = page.LastEvaluatedKey;
  } while (ExclusiveStartKey);

  console.log('refreshed', ok, 'failed', failed);
};
