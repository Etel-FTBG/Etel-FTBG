import * as Device from 'expo-device';
import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { savePushToken, removePushToken } from '../api/push';
import { reportPushProblem } from './pushReport';
import { translate } from '../i18n';
import { getPushStatus, setPushStatus } from './pushStatus';
import { alertRide, markRung, RIDE_CATEGORY, RIDE_CHANNEL, RIDE_TYPE, showAlert, wasRung } from './alertRules';

// Expo Go dropped remote-push support in SDK 53 - merely IMPORTING
// expo-notifications there throws a fatal "[runtime not ready]" error,
// since the library registers a native listener as a module-load side
// effect that Expo Go's build doesn't support. A static `import` at the
// top of this file would run that side effect unconditionally regardless
// of any if-guard around our own code, so the module is loaded with a
// conditional require() instead - never even touched when isExpoGo is
// true. Same "no-op in Expo Go, only works in a real build" treatment as
// the background-location module gets.
const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

// eslint-disable-next-line @typescript-eslint/no-var-requires
type NotificationsModule = typeof import('expo-notifications');
let Notifications: NotificationsModule | null = null;

if (!isExpoGo) {
  Notifications = require('expo-notifications') as NotificationsModule;
  // Foreground behavior — show the alert + play the sound even while the
  // app is open, since a driver needs to notice a new ride request
  // immediately regardless of whether they're looking at the screen.
  Notifications.setNotificationHandler({
    handleNotification: async (n) => {
      const show = showAlert(n.request.content.data);
      return { shouldShowAlert: show, shouldPlaySound: show, shouldSetBadge: false, shouldShowBanner: show, shouldShowList: show };
    },
  });
}

let cachedToken: string | null = null;

export async function registerForPushNotifications(): Promise<string | null> {
  if (!Notifications || !Device.isDevice) {
    // Push tokens aren't issued to simulators/emulators, and Expo Go
    // can't register at all (see above) — fail quietly, the app still
    // works via the existing polling either way.
    return null;
  }

  if (Platform.OS === 'android') {
    try {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Ride requests & updates',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#D4AF37',
        sound: 'default',
      });
      // New rides have their own channel, so a driver can set its sound in the phone's settings without changing the other alerts.
      await Notifications.setNotificationChannelAsync(RIDE_CHANNEL, {
        name: 'New rides and shop orders',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 500, 250, 500, 250, 500],
        lightColor: '#D4AF37',
        sound: 'default',
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      });
    } catch (e) {
      reportPushProblem('channel', e);
    }
  }

  // "See ride" under a new-ride alert. No "Decline": it could not be tested with the app closed.
  Notifications.setNotificationCategoryAsync(RIDE_CATEGORY, [{ identifier: 'see', buttonTitle: translate('See ride'), options: { opensAppToForeground: true } }]).catch(() => {});

  const existing = await Notifications.getPermissionsAsync();
  let finalStatus = existing.status;
  if (finalStatus !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync();
    finalStatus = requested.status;
  }
  if (finalStatus !== 'granted') {
    reportPushProblem('permission');
    setPushStatus('failed');
    return null;
  }

  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  try {
    const tokenResponse = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    cachedToken = tokenResponse.data;
  } catch (e) {
    reportPushProblem('token', e);
    if (getPushStatus() !== 'ready') setPushStatus('failed'); // a weak internet now does not undo an address the server already has
    return null;
  }

  try {
    await savePushToken(cachedToken);
    setPushStatus('ready');
  } catch (e) {
    reportPushProblem('save', e);
    if (getPushStatus() !== 'ready') setPushStatus('failed');
    // Non-fatal — the app still works via polling; retried on next
    // registerForPushNotifications() call (e.g. next login).
  }

  return cachedToken;
}

// The native Home is on screen and the server lists a new ride: ring now, also when the server's own alert is late or never comes.
export async function ringForRide(ride: number, title: string, body: string): Promise<void> {
  if (!Notifications || wasRung(ride)) return;
  const data = { type: RIDE_TYPE, ride_id: ride, local: 1 };
  markRung(alertRide(data));
  await Notifications.scheduleNotificationAsync({
    content: { title, body, data, sound: 'default', categoryIdentifier: RIDE_CATEGORY },
    trigger: { channelId: RIDE_CHANNEL },
  }).catch(() => {});
}

export async function unregisterPushNotifications() {
  setPushStatus('unknown');
  if (!Notifications || !cachedToken) return;
  try {
    await removePushToken(cachedToken);
  } catch {
    // best-effort; a stale server-side token just means one dead row
  } finally {
    cachedToken = null;
  }
}
