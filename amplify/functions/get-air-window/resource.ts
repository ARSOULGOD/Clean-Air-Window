import { defineFunction } from '@aws-amplify/backend';

export const getAirWindow = defineFunction({
  name: 'get-air-window',
  entry: './handler.ts',
  runtime: 22,
  timeoutSeconds: 10,
  memoryMB: 256,
  resourceGroupName: 'data',
});
