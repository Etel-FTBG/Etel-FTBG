import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import * as Updates from 'expo-updates';
import { boot } from '../api/client';
import { installedVersionCode } from '../../modules/etel-installer';
import { lastPointTime, savedPoints, setOnPoints } from '../location/backgroundLocationTask';
import { createStateReport } from './stateReport';

// Reads what stateReport.ts sends, and sends it also while the GPS task runs (app closed, screen off).
// Expo Go has no expo-notifications (see notifications/registerPush.ts).
const alertsAllowed = async (): Promise<boolean | undefined> => {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return undefined;
  try {
    const n = require('expo-notifications') as typeof import('expo-notifications');
    return (await n.getPermissionsAsync()).status === 'granted';
  } catch {
    return undefined;
  }
};

export const phoneState = createStateReport({
  post: (action, body) => boot(action, body),
  role: async () => JSON.parse((await SecureStore.getItemAsync('etel_hub_session')) || 'null')?.role,
  read: async () => {
    const waiting = await savedPoints();
    const lastPointAt = lastPointTime();
    const alerts = await alertsAllowed();
    const made = Updates.createdAt; // when the app code on this phone was published
    return {
      apk: installedVersionCode(),
      ...(made ? { code_date: made.toISOString().slice(0, 10) } : {}),
      ...(alerts === undefined ? {} : { alerts }),
      waiting,
      ...(lastPointAt ? { pos_age_s: Math.max(0, Math.round((Date.now() - lastPointAt) / 1000)) } : {}),
    };
  },
});

setOnPoints(() => {
  phoneState.tell().catch(() => {});
});
