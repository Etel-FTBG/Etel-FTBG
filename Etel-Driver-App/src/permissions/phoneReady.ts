// "Get this phone ready" (picture ND6): the four checks, and when the page shows. No phone modules here.
export type ReadyKey = 'locationAlways' | 'notifications' | 'battery' | 'overlay';

export const READY: { key: ReadyKey; icon: string; title: string; why: string; next: string }[] = [
  { key: 'locationAlways', icon: 'location-outline', title: 'Location: all the time', why: 'Counts your km when the screen is off', next: 'Next: location' },
  { key: 'notifications', icon: 'notifications-outline', title: 'Alerts with sound', why: 'You hear a new ride at once', next: 'Next: alerts' },
  { key: 'battery', icon: 'flash-outline', title: 'Battery: no limit', why: 'The phone does not stop ETEL', next: 'Next: battery' },
  { key: 'overlay', icon: 'sunny-outline', title: 'Golden light', why: 'Shows rides on top of other apps', next: 'Next: golden light' },
];

export const READY_LATER_KEY = 'etel_ready_later';
export const READY_LATER_MS = 3 * 24 * 60 * 60 * 1000;

// Only for drivers with "App GPS" on, never in a trip or after a tap on an alert, and not for three days after "Do it later".
export function showReady(o: { appGps: boolean; missing: number; laterAt: number; inTrip: boolean; fromAlert: boolean; now: number }): boolean {
  return o.appGps && o.missing > 0 && !o.inTrip && !o.fromAlert && !(o.laterAt > 0 && o.now - o.laterAt < READY_LATER_MS);
}
