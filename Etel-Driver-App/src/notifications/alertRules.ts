// Rules for ride alerts, with no phone modules, so tests can load them.
export const RIDE_CHANNEL = 'ride_requests'; // the same name as in delivery/api/webpush.php
export const RIDE_TYPE = 'new_ride_request';

let driverPageOnScreen = false;
export function setDriverPageOnScreen(on: boolean) {
  driverPageOnScreen = on;
}

// The web Driver rings by itself while it is on screen: no second alert then.
export function showAlert(data: { type?: unknown } | null | undefined): boolean {
  return !(driverPageOnScreen && data?.type === RIDE_TYPE);
}

// What a tap opens. The account must be one that drives.
export function tapOpensDriver(data: { type?: unknown } | null | undefined, role: string | undefined): boolean {
  return data?.type === RIDE_TYPE && (role === 'driver' || role === 'courier' || role === 'admin');
}
