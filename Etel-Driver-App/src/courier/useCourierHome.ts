import { AppState } from 'react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as Location from 'expo-location';
import { getCourierDemand, getCourierJobs, getCourierOrders, getCourierProfile } from '../api/courier';
import type { CourierProfile } from '../api/courier';
import { followCompany, getCompanyState } from '../hub/companies';
import { CourierJob, hasActiveCourierOrder } from './courierLogic';
import type { BusyArea, Hex } from '../driver/homeLogic';

export interface CourierHomeData {
  profile: CourierProfile | null;
  jobs: CourierJob[];
  areas: BusyArea[];
  hexes: Hex[];
  hexSize: number;
  loading: boolean;
  profileFresh: boolean;
  activeChecked: boolean;
  hasActiveOrder: boolean;
  profileError: string;
  activeError: string;
  jobsError: string;
  mayReadLocation: boolean | null;
}

const EMPTY: CourierHomeData = {
  profile: null,
  jobs: [],
  areas: [],
  hexes: [],
  hexSize: 700,
  loading: true,
  profileFresh: false,
  activeChecked: false,
  hasActiveOrder: false,
  profileError: '',
  activeError: '',
  jobsError: '',
  mayReadLocation: null,
};
const TICK_MS = 45000;
let kept: { user: number; data: CourierHomeData } = { user: 0, data: EMPTY };

function failure(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function useCourierHome(userId: number, shown: boolean) {
  const [data, setData] = useState<CourierHomeData>(kept.user === userId ? { ...kept.data, loading: true, profileFresh: false, activeChecked: false } : EMPTY);
  const now = useRef(data);
  const alive = useRef(true);
  const pending = useRef<Promise<void> | null>(null);

  const put = useCallback((part: Partial<CourierHomeData>) => {
    if (!alive.current) return;
    now.current = { ...now.current, ...part };
    kept = { user: userId, data: now.current };
    setData(now.current);
  }, [userId]);

  const refresh = useCallback(async () => {
    if (pending.current) return pending.current;
    const task = (async () => {
      const [profileResult, ownResult, jobsResult, demandResult, permissionResult] = await Promise.allSettled([
        getCourierProfile(),
        getCourierOrders(),
        getCourierJobs(),
        getCourierDemand(),
        Location.getForegroundPermissionsAsync(),
      ]);
      const patch: Partial<CourierHomeData> = { loading: false };

      if (profileResult.status === 'fulfilled') {
        patch.profile = profileResult.value;
        patch.profileFresh = true;
        patch.profileError = '';
        const isOnline = profileResult.value.status === 'online' || profileResult.value.status === 'busy';
        if (getCompanyState().online.delivery !== isOnline) await followCompany('delivery', isOnline, true);
      } else {
        patch.profileFresh = false;
        patch.profileError = failure(profileResult.reason, 'Could not load your Courier profile.');
      }

      if (ownResult.status === 'fulfilled' && Array.isArray(ownResult.value.orders)) {
        patch.activeChecked = true;
        patch.activeError = '';
        patch.hasActiveOrder = hasActiveCourierOrder(ownResult.value.orders);
      } else {
        patch.activeChecked = false;
        patch.activeError = ownResult.status === 'rejected'
          ? failure(ownResult.reason, 'Could not check your active delivery.')
          : 'The server returned an incomplete order list.';
      }

      if (jobsResult.status === 'fulfilled' && Array.isArray(jobsResult.value.orders)) {
        patch.jobs = jobsResult.value.orders;
        patch.jobsError = '';
      } else {
        patch.jobsError = jobsResult.status === 'rejected'
          ? failure(jobsResult.reason, 'Could not load jobs.')
          : 'The server returned an incomplete jobs list.';
      }

      if (demandResult.status === 'fulfilled') {
        if (Array.isArray(demandResult.value.areas)) patch.areas = demandResult.value.areas;
        if (Array.isArray(demandResult.value.hexes)) patch.hexes = demandResult.value.hexes;
        if (typeof demandResult.value.size_m === 'number' && demandResult.value.size_m > 0) patch.hexSize = demandResult.value.size_m;
      }

      if (permissionResult.status === 'fulfilled') patch.mayReadLocation = permissionResult.value.granted;
      put(patch);
    })();
    pending.current = task;
    try {
      await task;
    } finally {
      pending.current = null;
    }
  }, [put]);

  useEffect(() => {
    alive.current = true;
    if (!shown) return;
    refresh();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') refresh();
    }, TICK_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [shown, refresh]);

  useEffect(() => () => { alive.current = false; }, []);

  return { data, refresh };
}
