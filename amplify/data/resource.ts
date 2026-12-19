import { type ClientSchema, a, defineData } from "@aws-amplify/backend";
import { getAirWindow } from "../functions/get-air-window/resource";

const schema = a.schema({
  Activity: a.enum(['WALK', 'RUN', 'SENSITIVE']),
  Verdict: a.enum(['GO', 'TAKE_CARE', 'LIMIT_TIME']),
  Hour: a.customType({
    time: a.string().required(), pm25: a.float(), pm10: a.float(),
    aqi: a.integer().required(), category: a.string().required(),
  }),
  Window: a.customType({
    start: a.string().required(), end: a.string().required(),
    peakAqi: a.integer().required(), category: a.string().required(),
    verdict: a.ref('Verdict').required(), cleanerThanAvgPct: a.integer().required(),
    worstTime: a.string().required(),
  }),
  AirWindow: a.customType({
    cellId: a.string().required(), timezone: a.string().required(),
    fetchedAt: a.string().required(), stale: a.boolean().required(),
    hours: a.ref('Hour').array().required(), best: a.ref('Window'), advice: a.string().required(),
  }),
  getAirWindow: a
    .query()
    .arguments({ lat: a.float().required(), lon: a.float().required(), activity: a.ref('Activity').required() })
    .returns(a.ref('AirWindow'))
    .authorization((allow) => [allow.publicApiKey()])
    .handler(a.handler.function(getAirWindow)),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: "apiKey",
    apiKeyAuthorizationMode: {
      expiresInDays: 30,
    },
  },
});
