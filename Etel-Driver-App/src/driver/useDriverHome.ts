import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import { ApiError, boot } from '../api/client';
import { DriverProfile, getDriverProfile, getKpiSummary } from '../api/driver';
import { asRide, getNearbyRequests } from '../api/ride';
import { pollMs } from '../data/lowData';
import { followCompany, getCompanyState } from '../hub/companies';
import { appGps, ensureTracking, runningTrip, setTripFromPage } from '../location/backgroundLocationTask';
import { ActiveRide, NearbyRideRequest } from '../types/ride';
import { BusyArea, Debt, Hex, HomeState, homeState, newRides } from './homeLogic';

export interface Place { lat: number; lng: number }
interface City { name?: string; name_am?: string }
export interface HomeData {
  state: HomeState;
  driver: DriverProfile | null;
  hours: number | null;
  debt: Debt | null;
  areas: BusyArea[];
  hexes: Hex[];
  hexSize: number;
  surge: number | null;
  rides: NearbyRideRequest[];
  ridesAt: number; // when that list came (steady()), for the countdown
  ride: ActiveRide | null; // the driver's own trip
  rideAt: number; // when the last answer about it came (steady())
  away: boolean; // no answer yet, but the phone remembers a running trip
  code: string;
  city: string;
  cityAm: string;
  mayRead: boolean | null; // may the app read the phone's position? null = not asked yet
  place: Place | null;
  problem: string; // the server's own words when it refuses (for example not registered yet)
}

const EMPTY: HomeData = { state: 'loading', driver: null, hours: null, debt: null, areas: [], hexes: [], hexSize: 700, surge: null, rides: [], ridesAt: 0, ride: null, rideAt: 0, away: false, code: '', city: '', cityAm: '', mayRead: null, place: null, problem: '' };
// The last numbers stay while the app runs, so Home is not empty when it opens again.
let kept: { user: number; data: HomeData } = { user: 0, data: EMPTY };

const TICK_MS = 5000; // new rides while online; everything else is asked less often
const EVERY = { profile: 15000, trip: 5000, place: 10000, offline: 30000, slow: 60000, debt: 120000 };

// Seconds are counted with a clock that never jumps when the phone's time is changed.
export const steady = (): number => globalThis.performance?.now?.() ?? Date.now();

export function useDriverHome(userId: number, shown: boolean, onNewRide: (r: NearbyRideRequest) => void) {
  const [data, setData] = useState<HomeData>(kept.user === userId ? kept.data : EMPTY);
  const now = useRef(data);
  const at = useRef<Record<string, number>>({});
  const seen = useRef(new Set<number>());
  const writes = useRef(0); // go online / offline: an answer that was on its way before it is out of date
  const alive = useRef(true);
  const watch = useRef(0); // the new ride on the screen now
  const ring = useRef(onNewRide);
  ring.current = onNewRide;

  const put = useCallback((p: Partial<HomeData>) => {
    if (!alive.current) return;
    now.current = { ...now.current, ...p };
    kept = { user: userId, data: now.current };
    setData(now.current);
  }, [userId]);

  const due = (key: string, ms: number, force: boolean) => {
    const t = Date.now();
    if (!force && Math.abs(t - (at.current[key] || 0)) < ms) return false;
    at.current[key] = t;
    return true;
  };

  const readPlace = useCallback(async () => {
    at.current.place = Date.now();
    try {
      const may = (await Location.getForegroundPermissionsAsync()).granted;
      put({ mayRead: may });
      if (!may) return;
      const l = (await Location.getLastKnownPositionAsync({ maxAge: 60000 })) || (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      if (l) put({ place: { lat: l.coords.latitude, lng: l.coords.longitude } });
    } catch {
      // GPS is off: the map shows the city
    }
  }, [put]);

  const readProfile = useCallback(async (): Promise<boolean> => {
    const w = writes.current;
    try {
      const r = await getDriverProfile();
      if (w !== writes.current || !alive.current) return false;
      const ride = asRide(r.active_ride);
      const state = homeState(r.driver, ride);
      put({ driver: r.driver, state, ride, rideAt: steady(), away: false, problem: '', ...(state === 'online' ? {} : { rides: [] }) });
      if (state === 'trip') setTripFromPage(ride?.status === 'arrived' ? 0 : Number(ride?.id) || 0).catch(() => {});
      if (state === 'online' || state === 'trip') {
        // Online on the server (for example after a restart of the phone): the phone must send its position.
        if (!getCompanyState().online.ride) await followCompany('ride', true, true);
        else if (!appGps.hasPoint()) await ensureTracking(true);
      } else if (getCompanyState().online.ride) {
        await followCompany('ride', false); // the server took the driver offline
      }
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.status >= 400 && e.status < 500) put({ problem: e.message });
      else if (!now.current.driver) {
        // Started again without internet in the middle of a trip: the GPS must go on, and the page says so.
        const away = (await runningTrip()) > 0;
        put({ problem: 'Could not load. Check your connection.', away });
        if (away && !appGps.hasPoint()) await ensureTracking(true);
      }
      return false;
    }
  }, [put]);

  const readRides = useCallback(async (): Promise<boolean> => {
    const w = writes.current;
    try {
      const { requests } = await getNearbyRequests();
      if (w !== writes.current || !alive.current || now.current.state !== 'online') return false;
      // The ride on the screen, or one with this driver's price, left the list: it may be this driver's trip now. Ask before saying "gone".
      const left = now.current.rides.some((o) => (Number(o.id) === watch.current || Number(o.my_counter) > 0) && !requests.some((n) => Number(n.id) === Number(o.id)));
      if (left && (!(await readProfile()) || (now.current.state as HomeState) !== 'online')) return false;
      const fresh = newRides(requests, seen.current);
      fresh.forEach((id) => seen.current.add(id));
      put({ rides: requests, ridesAt: steady() });
      const first = requests.find((r) => Number(r.id) === fresh[0]);
      if (first) ring.current(first);
      return true;
    } catch {
      return false; // the next tick asks again
    }
  }, [put, readProfile]);

  const readSlow = useCallback(async () => {
    const me = now.current.place;
    const where = me ? { lat: me.lat, lng: me.lng } : {};
    const [k, dem, city] = await Promise.allSettled([
      getKpiSummary('today'),
      boot<{ areas?: BusyArea[]; hexes?: Hex[]; size_m?: number; surge_now?: number | null }>('driver_get_demand', where),
      boot<{ areas?: City[]; current?: City | null; nearest?: City | null }>('get_service_areas', where),
    ]);
    const p: Partial<HomeData> = {};
    if (k.status === 'fulfilled') p.hours = Number(k.value.online_hours) || 0;
    if (dem.status === 'fulfilled') Object.assign(p, { areas: dem.value.areas || [], hexes: dem.value.hexes || [], hexSize: Number(dem.value.size_m) || 700, surge: Number(dem.value.surge_now) || null });
    if (city.status === 'fulfilled') {
      const c = city.value.current || city.value.nearest || city.value.areas?.[0];
      p.city = c?.name || '';
      p.cityAm = c?.name_am || p.city;
    }
    put(p);
    if (!now.current.code && now.current.state === 'online') {
      boot<{ code?: string }>('driver_hail_code', {}).then((r) => put({ code: r.code || '' })).catch(() => {}); // not verified yet: no code
    }
  }, [put]);

  const readDebt = useCallback(() => boot<Debt>('driver_get_debt', {}).then((d) => put({ debt: d })).catch(() => {}), [put]);

  const tick = useCallback(async (force: boolean) => {
    if (AppState.currentState !== 'active') return;
    const trip = now.current.ride !== null; // the rider can cancel, the way gets shorter, the price of the server grows
    const place = force || (trip && due('place', EVERY.place - 500, false)) ? readPlace() : null;
    if (due('profile', trip ? pollMs(EVERY.trip) - 500 : now.current.state === 'offline' ? EVERY.offline : EVERY.profile, force)) await readProfile();
    const jobs: Promise<unknown>[] = [];
    if (now.current.state === 'online' && due('rides', pollMs(TICK_MS) - 500, force)) jobs.push(readRides());
    if (due('debt', EVERY.debt, force)) jobs.push(readDebt());
    await Promise.all(jobs);
    await place;
    if (due('slow', EVERY.slow, force)) await readSlow();
  }, [readPlace, readProfile, readRides, readDebt, readSlow]);

  useEffect(() => {
    alive.current = true;
    if (!shown) return;
    tick(true);
    const timer = setInterval(() => tick(false), TICK_MS);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') tick(true); });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [shown, tick]);
  useEffect(() => () => { alive.current = false; }, []);

  // Around go online / go offline: answers from before it are thrown away, then everything is read again.
  const during = useCallback(async (write: () => Promise<void>) => {
    writes.current++;
    try {
      await write();
    } finally {
      writes.current++;
      await readProfile();
      tick(true);
    }
  }, [tick, readProfile]);

  // Ask the trip and the requests now. fresh = both answers came.
  const look = useCallback(async (): Promise<{ data: HomeData; fresh: boolean }> => {
    const a = await readProfile();
    const b = now.current.state === 'online' ? await readRides() : true;
    return { data: now.current, fresh: a && b };
  }, [readProfile, readRides]);
  // The server gave this driver the ride.
  const take = useCallback((ride: ActiveRide) => put({ ride, rideAt: ride.trip_s !== undefined && ride.trip_s === now.current.ride?.trip_s ? now.current.rideAt : steady(), state: 'trip', rides: [] }), [put]);
  // The trip is closed: the page goes on at once, also when the next answer takes long.
  const leave = useCallback(() => put({ ride: null, state: homeState(now.current.driver, null) }), [put]);

  return { data, refresh: () => tick(true), during, look, take, leave, watch };
}
