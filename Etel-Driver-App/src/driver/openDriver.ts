import { useEffect } from 'react';
import { getDriverProfile } from '../api/driver';
import { loadHubConfigCache, refreshHubConfig } from '../hub/appConfig';
import { runningTrip } from '../location/backgroundLocationTask';
import { navRef } from '../navigation/navRef';
import { homeState, resumeTo } from './homeLogic';
import { nativeDriver } from './nativeDriver';

let opened = false; // an alert or this start already opened the Driver

// A tap on a new-ride alert. With the native Driver its Home stays below, so "back" from the ride goes there. ride = the ride of the alert.
export async function openDriverRide(ride = 0): Promise<void> {
  opened = true;
  await nativeDriver.load();
  if (!(await loadHubConfigCache())) await refreshHubConfig(); // the tap can be the very first start of the app
  if (nativeDriver.isOn()) navRef.navigate('DriverHome', { open: 'ride', ride }, { pop: true });
  else navRef.navigate('WebApp', { appKey: 'driver', skipSetup: true });
}

// Once after the app starts: a driver who is online or in a trip lands on the right screen. The server says which.
export function useDriverResume(ready: boolean): void {
  useEffect(() => {
    if (!ready || opened) return;
    let live = true;
    (async () => {
      if (!(await refreshHubConfig())) await loadHubConfigCache(); // the owner may have switched it off; without internet the last answer counts
      if (!live || opened || !nativeDriver.isOn()) return;
      // No answer: the phone remembers a running trip, and its GPS must go on.
      const r = await getDriverProfile().catch(() => null);
      const to = r ? resumeTo(homeState(r.driver, r.active_ride as { status?: string } | null)) : (await runningTrip()) > 0 ? 'trip' : null;
      if (!live || opened || !to || navRef.getCurrentRoute()?.name !== 'Hub') return; // the person already went somewhere else
      opened = true;
      navRef.navigate('DriverHome', to === 'trip' ? { open: 'trip' } : undefined);
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [ready]);
}
