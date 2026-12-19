import { defineBackend } from '@aws-amplify/backend';
import { RemovalPolicy, Stack } from 'aws-cdk-lib';
import { AttributeType, BillingMode, Table } from 'aws-cdk-lib/aws-dynamodb';
import { data } from './data/resource';
import { getAirWindow } from './functions/get-air-window/resource';
import { refreshCells } from './functions/refresh-cells/resource';

export const backend = defineBackend({ data, getAirWindow, refreshCells });
const fn = backend.getAirWindow.resources.lambda;
export const table = new Table(Stack.of(fn), 'ForecastCache', {
  partitionKey: { name: 'cellId', type: AttributeType.STRING },
  billingMode: BillingMode.PAY_PER_REQUEST, timeToLiveAttribute: 'expiresAt', removalPolicy: RemovalPolicy.DESTROY });
table.grantReadWriteData(fn);
backend.getAirWindow.addEnvironment('CACHE_TABLE', table.tableName);
table.grantReadWriteData(backend.refreshCells.resources.lambda);
backend.refreshCells.addEnvironment('CACHE_TABLE', table.tableName);
