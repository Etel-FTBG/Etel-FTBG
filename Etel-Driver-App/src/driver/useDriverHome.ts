import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import { ApiError, boot } from '../api/client';
import { DriverProfile, getDriverProfile, getKpiSummary } from '../api/driver';
import { getNearbyRequests } from '../api/ride';
import { pollMs } from '../data/lowData';
import { followCompany, getCompanyState } from '../hub/companies';
import { appGps, ensureTracking, setTripFromPage } from '../location/backgroundLocationTask';
import { NearbyRideRequest } from '../types/ride';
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
  code: string;
  city: string;
  cityAm: string;
  mayRead: boolean | null; // may the app read the phone's position? null = not asked yet
  place: Place | null;
  problem: string; // the server's own words when it refuses (for example not registered yet)
}

const EMPTY: HomeData = { state: 'loading', driver: null, hours: null, debt: null, areas: [], hexes: [], hexSize: 700, surge: null, rides: [], code: '', city: '', cityAm: '', mayRead: null, place: null, problem: '' };
// The last numbers stay while the app runs, so Home is not empty when it opens again.
let kept: { user: number; data: HomeData } = { user: 0, data: EMPTY };

const TICK_MS = 5000; // new rides while online; everything else is asked less often
const EVERY = { profile: 15000, offline: 30000, slow: 60000, debt: 120000 };

export function useDriverHome(userId: number, shown: boolean, onNewRide: (r: NearbyRideRequest) => void) {
  const [data, setData] = useState<HomeData>(kept.user === userId ? kept.data : EMPTY);
  const now = useRef(data);
  const at = useRef<Record<string, number>>({});
  const seen = useRef(new Set<number>());
  const writes = useRef(0); // go online / offline: an answer that was on its way before it is out of date
  const alive = useRef(true);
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

  const readProfile = useCallback(async () => {
    const w = writes.current;
    try {
      const r = await getDriverProfile();
      if (w !== writes.current || !alive.current) return;
      const ride = r.active_ride as { id?: number | string; status?: string } | null;
      const state = homeState(r.driver, ride);
      put({ driver: r.driver, state, problem: '', ...(state === 'online' ? {} : { rides: [] }) });
      if (state === 'trip') setTripFromPage(ride?.status === 'arrived' ? 0 : Number(ride?.id) || 0).catch(() => {});
      if (state === 'online' || state === 'trip') {
        // Online on the server (for example after a restart of the phone): the phone must send its position.
        if (!getCompanyState().online.ride) await followCompany('ride', true, true);
        else if (!appGps.hasPoint()) await ensureTracking(true);
      } else if (getCompanyState().online.ride) {
        await followCompany('ride', false); // the server took the driver offline
      }
    } catch (e) {
      if (e instanceof ApiError && e.status >= 400 && e.status < 500) put({ problem: e.message });
      else if (!now.current.driver) put({ problem: 'Could not load. Check your connection.' });
    }
  }, [put]);

  const readRides = useCallback(async () => {
    const w = writes.current;
    try {
      const { requests } = await getNearbyRequests();
      if (w !== writes.current || !alive.current || now.current.state !== 'online') return;
      const fresh = newRides(requests, seen.current);
      fresh.forEach((id) => seen.current.add(id));
      put({ rides: requests });
      const first = requests.find((r) => Number(r.id) === fresh[0]);
      if (first) ring.current(first);
    } catch {
      // the next tick asks again
    }
  }, [put]);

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
    const place = force ? readPlace() : null;
    if (due('profile', now.current.state === 'offline' ? EVERY.offline : EVERY.profile, force)) await readProfile();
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

  return { data, refresh: () => tick(true), during };
}
