import { useCallback, useEffect, useRef, useState } from 'react';
import { Vibration } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { Alert, translate } from '../i18n';
import { appGps, flushSavedPoints, savedPoints } from '../location/backgroundLocationTask';
import { ActiveRide } from '../types/ride';
import { success, tap } from '../utils/haptics';
import { birr } from './homeLogic';
import { cashOnce, endOnce, rateOnce, stillOnce, waitOnce } from './rideActions';
import { arrivedAt, arrivedText, firstName } from './rideLogic';
import { askFinished, cashProblem, endProblem, gpsLine, payWay, QUIET_CLOSED_MS, QUIET_WAIT_MS, toCollect, waitProblem } from './tripLogic';
import type { useDriverHome } from './useDriverHome';
import type { News } from './useRideFlow';

const START_KEY = 'etel_driver_trip_start'; // only for an older server that does not send the seconds
const LOOK_MS = 5000;
const DONE_MS = 10000;
const STALE_MS = 20000; // appGps.hasPoint() says no only after this long
interface Done { id: number; name: string; amount: number | null; cash: boolean; stars: number }

// The running trip: End trip, the cash, waiting, the stars and "Is the trip finished?". The page itself is TripSheet.tsx.
export function useTripFlow(home: ReturnType<typeof useDriverHome>, shown: boolean, net: boolean) {
  const { data, during, take, leave } = home;
  const trip = data.state === 'trip' && data.ride && data.ride.status !== 'accepted' ? data.ride : null;
  const id = Number(trip?.id) || 0;
  const running = trip?.status === 'in_progress';
  const [busy, setBusy] = useState<'' | 'end' | 'cash' | 'wait' | 'still'>('');
  const [say, setSay] = useState<News | null>(null);
  const [stars, setStars] = useState(0);
  const [details, setDetails] = useState(false);
  const [asking, setAsking] = useState(false); // "Is the trip finished?"
  const [done, setDone] = useState<Done | null>(null);
  const lock = useRef(false);
  const quietUntil = useRef(0);
  const cashed = useRef(0);
  const before = useRef<ActiveRide | null>(null);
  const picked = useRef(0); // the stars, for the moment the trip closes
  picked.current = stars;

  const [start, setStart] = useState<string | null>(null);
  useEffect(() => { SecureStore.getItemAsync(START_KEY).then((v) => setStart((s) => s || v)).catch(() => {}); }, []);
  const firstAt = id ? arrivedAt(start, id) : 0;
  useEffect(() => {
    if (!running || firstAt || trip?.trip_s !== undefined) return;
    const text = arrivedText(id, Date.now());
    setStart(text);
    SecureStore.setItemAsync(START_KEY, text).catch(() => {});
  }, [running, firstAt, id, trip?.trip_s]);

  // The GPS line: does the phone give points, and how many wait for the internet?
  const [gps, setGps] = useState({ point: true, quiet: 0, saved: 0 });
  useEffect(() => {
    if (!running || !shown) return;
    let live = true;
    let goodAt = Date.now();
    let had = 0;
    const read = async () => {
      const point = appGps.hasPoint();
      if (point) { goodAt = Date.now(); had = STALE_MS; }
      const saved = await savedPoints();
      if (live) setGps({ point, quiet: point ? 0 : Math.abs(Date.now() - goodAt) + had, saved });
    };
    read();
    const timer = setInterval(read, LOOK_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [running, shown, id, net]);
  const line = gpsLine({ net, may: data.mayRead, ...gps });

  const ask = !!trip && running && !busy && askFinished(trip, { now: Date.now(), quietUntil: quietUntil.current, gpsOk: line.tone === 'ok', net });
  useEffect(() => {
    if (ask && shown) Vibration.vibrate([0, 300, 150, 300]);
    setAsking(ask && shown);
  }, [ask, shown]);
  const hush = (ms: number) => { quietUntil.current = Date.now() + ms; setAsking(false); };

  // A trip that waited for its money left: "Cash received", the rider paid in the app, or the office closed it.
  useEffect(() => {
    if (!shown) { before.current = null; return; }
    if (data.state === 'loading') return;
    const was = before.current;
    before.current = data.ride;
    if (Number(was?.id) === Number(data.ride?.id)) return;
    setSay(null);
    setDetails(false);
    setStars(0);
    quietUntil.current = 0;
    if (data.ride) setDone(null);
    else if (was?.status === 'arrived') {
      const n = Number(was.id);
      if (picked.current) rateOnce(n, picked.current);
      setDone({ id: n, name: firstName(was.passenger_name, translate('the rider')), amount: toCollect(was), cash: cashed.current === n, stars: picked.current });
      Vibration.vibrate(300);
    }
  }, [data.ride, data.state, shown]);
  // It leaves by itself, so the next ride can open.
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(null), DONE_MS);
    return () => clearTimeout(timer);
  }, [done]);

  const run = useCallback(async (what: typeof busy, write: () => Promise<void>, words: (e: unknown) => string) => {
    if (lock.current) return; // two quick taps are one
    lock.current = true;
    setBusy(what);
    setSay(null);
    try {
      await write();
    } catch (e) {
      setSay({ text: words(e), bad: true });
    } finally {
      lock.current = false;
      setBusy('');
    }
  }, []);
  const choose = (title: string, text: string, no: string, yes: string): Promise<boolean> =>
    new Promise((r) => Alert.alert(title, text, [{ text: no, style: 'cancel', onPress: () => r(false) }, { text: yes, onPress: () => r(true) }], { cancelable: true, onDismiss: () => r(false) }));

  // First the saved points, because they are kilometres of this trip. Then the server counts the price.
  const end = async (sure = false) => {
    if (!trip || !running || busy) return;
    if (!sure && !(await choose('End the trip?', 'The server counts the price now. Do it when the rider gets out.', 'Not yet', 'End trip'))) return;
    await run('end', async () => {
      const { left } = await flushSavedPoints(4500);
      if (left > 0 && !(await choose('A part of your way is still on this phone', 'The internet is weak. If you end the trip now, the kilometres can be too low.', 'Wait', 'End now'))) return;
      await during(async () => {
        const now = await endOnce(trip);
        if (now) take(now); else leave();
        success();
      });
    }, endProblem);
  };
  const cash = async () => {
    if (!trip || busy) return;
    const n = toCollect(trip) || 0;
    if (n > 0 && !(await choose('Did you get the money?', `ETB ${birr(n)}`, 'Not yet', 'Yes, cash received'))) return;
    await run('cash', () => during(async () => {
      await cashOnce(id);
      cashed.current = id;
      leave();
      success();
    }), cashProblem);
  };
  const wait = () => {
    if (!trip || !running) return;
    tap();
    return run('wait', () => during(async () => { take({ ...trip, wait_active: await waitOnce(id, !trip.wait_active) }); }), waitProblem);
  };
  const still = () => run('still', async () => {
    await stillOnce(id);
    hush(QUIET_WAIT_MS);
  }, () => 'No signal. Try again.');

  return {
    trip, running, busy, say, stars, details, asking, done, line, firstAt,
    way: trip ? payWay(trip) : 'cash',
    end: () => end(), cash, wait, still,
    endNow: () => { hush(60000); return end(true); }, // "Yes, end the trip" was the question
    toggleDetails: () => setDetails((d) => !d),
    rate: (n: number) => { tap(); if (done) { rateOnce(done.id, n); setDone({ ...done, stars: n }); } else setStars(n); },
    closeDone: () => setDone(null),
    back: (): boolean => {
      if (busy) return true;
      if (asking) { hush(QUIET_CLOSED_MS); return true; }
      if (done) { setDone(null); return true; }
      return false;
    },
  };
}
export type TripFlow = ReturnType<typeof useTripFlow>;
