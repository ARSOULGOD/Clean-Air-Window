import { defineFunction } from '@aws-amplify/backend';

export const refreshCells = defineFunction({
  name: 'refresh-cells',
  entry: './handler.ts',
  runtime: 22,
  schedule: 'every 1h',
  timeoutSeconds: 60,
  resourceGroupName: 'data',
});
