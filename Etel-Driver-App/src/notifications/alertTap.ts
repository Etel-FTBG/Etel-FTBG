import Constants, { ExecutionEnvironment } from 'expo-constants';
import { boot } from '../api/client';
import { getSession } from '../hub/session';
import { hostRun } from '../hub/webHost';
import { alertRide, RIDE_TYPE, tapOpensDriver } from './alertRules';

type Response = import('expo-notifications').NotificationResponse;

// A tap on a new-ride alert opens the web Driver and lets it ask for the requests at once. Also when the tap started the app.
export function listenForAlertTaps(openDriver: (ride: number) => void): () => void {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return () => {};
  let N: typeof import('expo-notifications');
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    N = require('expo-notifications');
  } catch {
    return () => {};
  }
  let done = '';
  const handle = (r: Response | null) => {
    if (!r || r.notification.request.identifier === done) return;
    done = r.notification.request.identifier;
    if (!tapOpensDriver(r.notification.request.content.data, getSession()?.role)) return;
    const data = r.notification.request.content.data;
    const ride = data?.type === RIDE_TYPE ? alertRide(data) : 0; // "Is the trip finished?" is about the running trip, not a new ride
    openDriver(ride);
    if (ride && !data?.local) boot('driver_alert_opened', { ride_id: ride }).catch(() => {}); // only a count; an older server does not know it
    // A page that was already open: ask for the requests now. A new page asks by itself when it loads.
    setTimeout(() => hostRun('driver', 'if(window.pollNearby)window.pollNearby();'), 400);
  };
  try {
    handle(N.getLastNotificationResponse());
    N.clearLastNotificationResponse(); // the same tap must not open the Driver again at the next start
  } catch {
    // not in this build
  }
  const sub = N.addNotificationResponseReceivedListener(handle);
  return () => sub.remove();
}
