import * as Location from 'expo-location';
import { showLocationDisclosure } from '../permissions/locationDisclosure';
import * as TaskManager from 'expo-task-manager';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { AppState } from 'react-native';
import { boot } from '../api/client';
import { translate } from '../i18n';
import { setOnlineState } from '../online/onlineState';
import { refreshCounts } from '../online/liveCounts';
import { isLowData, loadLowData } from '../data/lowData';
import { createAppGps } from './appGps';
import { createPointQueue } from './pointQueue';
import { createSender } from './pointSender';
import { trackingPlan, TrackingPlan } from './trackingPlan';
import { createTripCounts } from './tripCounts';

export const LOCATION_TASK_NAME = 'etel-driver-location-task';

// Expo Go has no custom native config, so it can't run a real Android
// foreground service — calling startLocationUpdatesAsync's
// `foregroundService` option there doesn't just fail, it crashes the
// whole app (and can leave a broken task registration that crash-loops
// the app on next launch too). This is the same "no real background
// location in Expo Go" limitation flagged from the start of this
// project — skip it gracefully there instead of attempting it, same
// treatment as the push-notifications module gets.
const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

// Every point is saved on the phone first and sent from there (pointQueue.ts, pointSender.ts), so no internet and a killed app lose nothing.
const store = {
  get: (k: string) => SecureStore.getItemAsync(k),
  set: (k: string, v: string) => SecureStore.setItemAsync(k, v),
  del: (k: string) => SecureStore.deleteItemAsync(k),
};
const queue = createPointQueue(store);
const tripCounts = createTripCounts(store);
// Who sends while the web Driver is open: the app or the page (appGps.ts).
export const appGps = createAppGps();
const sender = createSender({ queue, post: (action, body) => boot(action, body), onAnswer: appGps.gotAnswer, counts: tripCounts.of });

// Set from the old native ride screens. Without it, the running trip is asked from the server below.
let currentRideId: number | undefined;

// Set by the hub's master online switch: also keep the delivery (courier) position fresh in the background.
let courierLocation = false;
export function setCourierLocationEnabled(on: boolean) {
  courierLocation = on;
}
// True while the web Driver app is open on screen. It reports its own position every 5 s (with the phone's GPS speed), so the native task
// stays quiet then: two different position sources interleaved on one trip made the meter count kilometres and stop the waiting clock
// while the vehicle stood still. When the app goes to the background the web page stops, and the native task takes over again.
let webDriverForeground = false;
export function setWebDriverForeground(on: boolean) {
  webDriverForeground = on;
  if (on) sender.flush().catch(() => {}); // points saved earlier go before the page starts reporting
}
export function setActiveRideIdForLocationTask(rideId: number | undefined) {
  currentRideId = rideId;
}

// The running trip, as the server knows it: asked at most every 30 s, kept on the phone for a restart. 0 = none.
const TRIP_KEY = 'etel_trip';
const TRIP_EVERY_MS = 30000;
let trip: { ride: number; at: number } | null = null;

// What the phone knows now. No network, so a point is never held up.
async function knownRide(): Promise<number> {
  if (!trip) {
    let ride = 0;
    try {
      ride = Number(await SecureStore.getItemAsync(TRIP_KEY)) || 0;
    } catch {
      // unreadable: the server is asked below
    }
    if (!trip) trip = { ride, at: 0 };
  }
  return currentRideId ?? trip.ride;
}

async function askRunningRide(): Promise<void> {
  const mine = trip;
  if (!mine || Math.abs(Date.now() - mine.at) < TRIP_EVERY_MS) return;
  mine.at = Date.now();
  try {
    // Only an account that drives may ask: the server creates a driver row for whoever asks (service givers go online too).
    const role = JSON.parse((await SecureStore.getItemAsync('etel_hub_session')) || 'null')?.role;
    if (role && role !== 'driver' && role !== 'courier') return;
    const r = await boot<{ active_ride?: { id: number | string; status: string } | null }>('driver_get_profile');
    if (trip !== mine) return; // signed out or offline meanwhile
    const a = r?.active_ride;
    mine.ride = a && (a.status === 'accepted' || a.status === 'in_progress') ? Number(a.id) || 0 : 0;
    await SecureStore.setItemAsync(TRIP_KEY, String(mine.ride));
  } catch {
    // no internet: keep what was known
  }
}

// Android refuses to (re)start the location service from the background, so the interval changes only with the app in front.
// The words of its notice as well: they are set at the start of a trip and stay, so they hold no numbers that would get old.
let appliedEveryMs = 0;
let appliedTrip = false;
async function applyInterval(everyMs: number) {
  const inTrip = (await knownRide()) > 0;
  if (isExpoGo || (appliedEveryMs === everyMs && appliedTrip === inTrip) || AppState.currentState !== 'active') return;
  try {
    if (!(await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME))) return;
    await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, trackingOptions(everyMs, inTrip));
    appliedEveryMs = everyMs;
    appliedTrip = inTrip;
  } catch (e) {
    console.warn('[locationTask] interval not changed', e);
  }
}

function trackingOptions(everyMs: number, inTrip = false): Location.LocationTaskOptions {
  return {
    accuracy: Location.Accuracy.High,
    timeInterval: everyMs,
    distanceInterval: 0,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: inTrip ? translate('On a trip') : 'ETEL — Online',
      notificationBody: inTrip ? translate('GPS is working') : 'Sharing your location so riders and dispatch can find you.',
      notificationColor: '#D4AF37',
    },
    pausesUpdatesAutomatically: false,
  };
}

// Back in front (for example to type the PIN): put the right interval at once, not at the next point.
AppState.addEventListener('change', (state) => {
  if (state === 'active' && appliedEveryMs) currentPlan().then((p) => applyInterval(p.takeEveryMs)).catch(() => {});
});

let lowDataLoaded: Promise<unknown> | null = null;
async function currentPlan(): Promise<TrackingPlan> {
  if (!lowDataLoaded) lowDataLoaded = loadLowData();
  await lowDataLoaded;
  return trackingPlan((await knownRide()) > 0, isLowData());
}

let lastSendAt = 0;
// For the office (driver/phoneState.ts listens): when the phone last gave a position.
let lastPointAt = 0;
let onPoints: () => void = () => {};
export const lastPointTime = () => lastPointAt;
export interface DeviceLocationPoint {
  lat: number;
  lng: number;
  heading: number | null;
  at: number;
}
let latestDevicePoint: DeviceLocationPoint | null = null;
const pointListeners = new Set<(point: DeviceLocationPoint) => void>();
export const lastDevicePoint = () => latestDevicePoint;
export function subscribeDevicePoint(listener: (point: DeviceLocationPoint) => void): () => void {
  pointListeners.add(listener);
  if (latestDevicePoint) listener(latestDevicePoint);
  return () => pointListeners.delete(listener);
}
export function setOnPoints(f: () => void) {
  onPoints = f;
}
async function takePoints(locations: Location.LocationObject[]) {
  appGps.gotPoint((await currentPlan()).takeEveryMs);
  lastPointAt = Math.round(locations[locations.length - 1].timestamp) || Date.now();
  const last = locations[locations.length - 1];
  latestDevicePoint = {
    lat: last.coords.latitude,
    lng: last.coords.longitude,
    heading: last.coords.heading,
    at: lastPointAt,
  };
  pointListeners.forEach((listener) => listener(latestDevicePoint!));
  // Never two sources for one trip: without the "App GPS" switch the web Driver reports the position itself while it is on screen.
  const mine = appGps.appMaySend(webDriverForeground, AppState.currentState === 'active');
  await tripCounts.add(await knownRide(), locations.map((l) => Math.round(l.timestamp) || Date.now()), mine);
  if (mine) await saveAndSend(locations);
  onPoints();
  await askRunningRide();
  await applyInterval((await currentPlan()).takeEveryMs);
}

async function saveAndSend(locations: Location.LocationObject[]) {
  const ride = await knownRide();
  await queue.add(
    locations.map((l) => ({
      t: Math.round(l.timestamp) || Date.now(),
      lat: l.coords.latitude,
      lng: l.coords.longitude,
      acc: l.coords.accuracy ?? 999,
      spd: typeof l.coords.speed === 'number' && l.coords.speed >= 0 ? l.coords.speed : null,
      mock: l.mocked === true,
      ride,
    })),
    ride
  );
  if (Math.abs(Date.now() - lastSendAt) < (await currentPlan()).sendEveryMs) return;
  lastSendAt = Date.now();
  await sender.flush();
}

// The web Driver page saw the trip change in the server's own answer. 0 = no trip.
export async function setTripFromPage(ride: number): Promise<void> {
  const changed = (await knownRide()) !== ride;
  trip = { ride, at: Date.now() };
  if (!changed) return;
  await SecureStore.setItemAsync(TRIP_KEY, String(ride)).catch(() => {});
  await applyInterval((await currentPlan()).takeEveryMs);
}

export const runningTrip = knownRide;

// The page is online but the phone gives no points (for example after a restart of the phone): start the location service again.
// Never asks for a permission here. `whileOpenOk` (native Driver): "only while using the app" is enough, because Android lets a location service
// that starts with the app in front go on when the screen goes off.
let ensuredAt = 0;
export async function ensureTracking(whileOpenOk = false): Promise<void> {
  if (isExpoGo || AppState.currentState !== 'active' || Math.abs(Date.now() - ensuredAt) < 60000) return;
  ensuredAt = Date.now();
  try {
    if (!(await Location.getBackgroundPermissionsAsync()).granted && !(whileOpenOk && (await Location.getForegroundPermissionsAsync()).granted)) return;
    const inTrip = (await knownRide()) > 0;
    await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, trackingOptions(5000, inTrip));
    appliedEveryMs = 5000;
    appliedTrip = inTrip;
    setOnlineState(true);
  } catch (e) {
    console.warn('[locationTask] could not start again', e);
  }
}

// For "End trip": send what is saved first, but wait only a few seconds.
export function flushSavedPoints(ms: number): Promise<{ done: boolean; left: number }> {
  return sender.flushWithin(ms);
}

// How many points wait on this phone (picture ND9).
export const savedPoints = (): Promise<number> => queue.size().catch(() => 0);

// For sign-out: the points and the trip belong to the account that leaves.
export async function clearSavedPoints(): Promise<void> {
  trip = null;
  await queue.clear().catch(() => {});
  await tripCounts.clear();
  await SecureStore.deleteItemAsync(TRIP_KEY).catch(() => {});
}

TaskManager.defineTask(LOCATION_TASK_NAME, async ({ data, error }) => {
  if (error) {
    console.warn('[locationTask] error', error);
    return;
  }
  const { locations } = (data as { locations: Location.LocationObject[] }) || {};
  const last = locations?.[locations.length - 1];
  if (!last) return;

  try {
    await takePoints(locations);
  } catch (e) {
    console.warn('[locationTask] update failed', e);
  }
  if (courierLocation) {
    boot('courier_update_location', { lat: last.coords.latitude, lng: last.coords.longitude }).catch(() => {});
  }
  // Keeps the golden light's trip / order / delivery counts fresh while the app is in the background (throttled).
  refreshCounts().catch(() => {});
});

export async function startDriverLocationTracking(whileOpenOk = false) {
  if (isExpoGo) {
    // No real background service available here — the driver still goes
    // online and everything else works, just without a persistent
    // notification or updates while the app is fully backgrounded. A real
    // build is required to test that part.
    return;
  }

  const { status: fgStatus } = await Location.requestForegroundPermissionsAsync();
  if (fgStatus !== 'granted') throw new Error('Foreground location permission denied');

  // The native Driver asks for "all the time" in "Get this phone ready" and works without it ("Do it later").
  if (!whileOpenOk) {
    // Google Play: the plain-words disclosure comes first, and the person can refuse it.
    const bgNow = await Location.getBackgroundPermissionsAsync();
    if (!bgNow.granted && !(await showLocationDisclosure())) throw new Error('Background location permission denied');
    const { status: bgStatus } = await Location.requestBackgroundPermissionsAsync();
    if (bgStatus !== 'granted') throw new Error('Background location permission denied');
  }

  sender.flush().catch(() => {}); // anything left from before
  const already = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME);
  if (already) {
    setOnlineState(true);
    return;
  }

  await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, trackingOptions(5000)); // 5 s until the server says there is no trip
  appliedEveryMs = 5000;
  appliedTrip = false;
  setOnlineState(true);
}

export async function stopDriverLocationTracking() {
  courierLocation = false;
  setOnlineState(false);
  if (isExpoGo) {
    currentRideId = undefined;
    return;
  }
  const already = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME);
  if (already) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
  }
  currentRideId = undefined;
  appliedEveryMs = 0;
  trip = null;
}
