// Rules for ride alerts, with no phone modules, so tests can load them.
export const RIDE_CHANNEL = 'ride_requests'; // the same name as in delivery/api/webpush.php
export const RIDE_TYPE = 'new_ride_request';

let driverPageOnScreen = false;
export function setDriverPageOnScreen(on: boolean) {
  driverPageOnScreen = on;
}

// Rides the native Home already rang for: the server's alert for the same ride stays quiet, and the other way round.
const rung = new Set<number>();
export const markRung = (ride: number) => { if (ride) rung.add(ride); };
export const wasRung = (ride: number): boolean => rung.has(ride);

// The web Driver rings by itself while it is on screen: no second alert then.
export function showAlert(data: { type?: unknown; ride_id?: unknown; local?: unknown; wake?: unknown } | null | undefined): boolean {
  if (data?.type !== RIDE_TYPE) return true;
  if (data.wake) return false; // only wakes the app; it has no words, and must not count as rung
  if (data.local) return true;
  const ride = alertRide(data);
  const show = !driverPageOnScreen && !wasRung(ride);
  if (show) markRung(ride);
  return show;
}

// Under a new-ride alert: one button. It opens the app like a tap on the alert.
export const RIDE_CATEGORY = 'ride_request'; // the same name as in delivery/api/webpush.php

// The trip of an alert, to count the tap (Admin > Test week). 0 = none.
export function alertRide(data: { ride_id?: unknown } | null | undefined): number {
  return Number(data?.ride_id) || 0;
}

// What a tap opens. The account must be one that drives.
export function tapOpensDriver(data: { type?: unknown; action?: unknown } | null | undefined, role: string | undefined): boolean {
  return (data?.type === RIDE_TYPE || data?.action === 'ride_still') && (role === 'driver' || role === 'courier' || role === 'admin');
}
