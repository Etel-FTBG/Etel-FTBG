import { MutableRefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Vibration } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { getEtelShare } from '../api/ride';
import { Alert } from '../i18n';
import { ActiveRide, NearbyRideRequest } from '../types/ride';
import { success, tap } from '../utils/haptics';
import { acceptOnce, cancelOnce, counterOnce, declineOnce, startOnce } from './rideActions';
import {
  AcceptProblem, acceptProblem, cancelProblem, arrivedAt, arrivedText, counterProblem, counterStart, counterStep, needsPin, nextRide, offerNews, pickRide, pinKey, rideView, secondsNow, startProblem, timeLeft,
} from './rideLogic';
import { cancelText } from './tripLogic';
import { HomeData, steady } from './useDriverHome';

export interface News { text: string; bad?: boolean; pay?: boolean }
export type Busy = '' | 'accept' | 'counter' | 'start' | 'cancel';
interface Home {
  data: HomeData;
  during: (write: () => Promise<void>) => Promise<void>;
  look: () => Promise<{ data: HomeData; fresh: boolean }>;
  take: (ride: ActiveRide) => void;
  watch: MutableRefObject<number>;
}
const ARRIVED_KEY = 'etel_driver_arrived';
const GONE_MS = 8000;
const GUARD_MS = 600; // a ride that opens under the finger is not accepted or declined by that same tap
const GONE = { title: 'This ride is gone', text: 'Another driver took it, or the rider cancelled.' };
const LATE = { title: 'Too late for this ride', text: 'The time for this ride is over.' };
const ENDED = { title: 'This trip is not active any more', text: 'It was cancelled or finished.', stay: true };
type Gone = { title: string; text: string; stay?: boolean };

// A new ride, the price offer, going to pickup and the PIN. quiet = a window or a question is open: a new ride does not open by itself then.
export function useRideFlow(home: Home, shown: boolean, quiet: boolean) {
  const { data, during, look, take, watch } = home;
  const [openId, setId] = useState(0);
  const now = useRef(0); // the same, at once: an alert and the list can open a ride in the same moment, and the alert wins
  const setOpenId = useCallback((id: number) => { now.current = id; setId(id); }, []);
  const seeking = useRef(false); // an alert was tapped: its ride first, not the first of the list
  const [gone, setGone] = useState<Gone | null>(null);
  const [say, setSay] = useState<News | null>(null);
  const [price, setPrice] = useState(0); // over 0 = the counter-offer is open
  const [busy, setBusy] = useState<Busy>('');
  const [share, setShare] = useState<number | null>(null);
  const [saved, setSaved] = useState<string | null>(null); // "I have arrived" of one trip
  const [digits, setDigits] = useState('');
  const [locked, setLocked] = useState(false);
  const [hidden, setHidden] = useState<number[]>([]); // declined on this phone, or lost
  const closed = useRef(new Set<number>()); // looked at and closed: does not open by itself again
  const last = useRef<{ req: NearbyRideRequest; at: number } | null>(null);
  const openedAt = useRef(0);
  const first = useRef<Record<number, number>>({}); // the time left when the ride was first seen: a full ring
  const before = useRef<ActiveRide | null>(null);
  const mine = useRef(0); // the trip this driver ended or accepted here: no news about it
  const lock = useRef(false);

  const rides = useMemo(() => data.rides.filter((r) => !hidden.includes(Number(r.id))), [data.rides, hidden]);
  const req = openId ? rides.find((r) => Number(r.id) === openId) || null : null;
  const arrived = data.ride ? arrivedAt(saved, Number(data.ride.id)) : 0;
  const view = rideView(data.state, data.ride, arrived);
  watch.current = openId;

  useEffect(() => { SecureStore.getItemAsync(ARRIVED_KEY).then(setSaved).catch(() => {}); }, []);
  useEffect(() => {
    if (shown && share === null && data.state !== 'loading') getEtelShare().then(setShare).catch(() => {});
  }, [shown, share, data.state]);

  const show = useCallback((id: number) => {
    closed.current.delete(id);
    openedAt.current = Date.now();
    last.current = null;
    setGone(null);
    setSay(null);
    setPrice(0);
    setOpenId(id);
  }, []);
  const close = useCallback(() => {
    if (openId) closed.current.add(openId);
    setOpenId(0);
    setGone(null);
    setPrice(0);
    setSay(null);
  }, [openId]);
  const lose = useCallback((what: Gone) => {
    setOpenId(0);
    setPrice(0);
    setSay(null);
    setGone(what);
  }, []);

  // The list changed: open a new ride, tell what changed on the open one, or say clearly that it is gone.
  useEffect(() => {
    if (!shown || busy) return;
    if (data.state !== 'online') {
      if (openId) { setOpenId(0); setPrice(0); }
      return;
    }
    if (openId) {
      if (!req) {
        const l = last.current;
        const over = l ? secondsNow(timeLeft(l.req), l.at, steady()) === 0 : false;
        lose(over ? LATE : GONE);
        return;
      }
      const news = offerNews(last.current?.req, req);
      last.current = { req, at: data.ridesAt };
      if (news) {
        setPrice(0);
        setSay({ text: news === 'raised' ? 'The rider raised the offer.' : 'The rider did not take your price. You can still accept the price of the rider.' });
        if (news === 'raised') Vibration.vibrate(300);
      }
      return;
    }
    const fresh = quiet || gone || now.current || seeking.current ? undefined : rides.find((r) => !closed.current.has(Number(r.id)));
    if (fresh) show(Number(fresh.id));
  }, [data.state, data.rides, data.ridesAt, rides, req, openId, shown, quiet, busy, gone, show, lose]);
  // "This ride is gone" leaves by itself, then the next ride can open.
  useEffect(() => {
    if (!gone || gone.stay) return;
    const timer = setTimeout(() => setGone(null), GONE_MS);
    return () => clearTimeout(timer);
  }, [gone]);

  // The own trip came or went without a tap here: the rider took the price, or the trip was cancelled.
  useEffect(() => {
    if (!shown) { before.current = null; return; }
    if (data.state === 'loading') return;
    const was = before.current;
    const ride = data.ride;
    before.current = ride;
    if (Number(was?.id) === Number(ride?.id)) return;
    setDigits('');
    setLocked(false);
    if (ride) {
      setGone(null);
      const l = last.current;
      const took = l && Number(l.req.id) === Number(ride.id) && Number(l.req.my_counter) > 0 && mine.current !== Number(ride.id);
      setSay(took ? { text: 'The rider took your price.' } : null);
      if (took) { Vibration.vibrate([0, 300, 150, 300]); success(); }
    } else if ((was?.status === 'accepted' || was?.status === 'in_progress') && mine.current !== Number(was.id)) {
      Vibration.vibrate(500);
      lose(ENDED);
    }
  }, [data.ride, data.state, shown, lose]);

  const run = async (what: Busy, write: () => Promise<void>, failed: (e: unknown) => void) => {
    if (lock.current) return; // two quick taps are one
    lock.current = true;
    setBusy(what);
    setSay(null);
    try {
      await write();
    } catch (e) {
      failed(e);
    } finally {
      lock.current = false;
      setBusy('');
    }
  };
  const early = () => Date.now() - openedAt.current < GUARD_MS;

  // A trip that becomes this driver's own: a new ride, an offer, or a rider linked by Street Hail.
  const own = (get: () => Promise<ActiveRide>, failed: (e: unknown) => void) => run('accept', () => during(async () => {
    const ride = await get();
    mine.current = Number(ride.id);
    take(ride);
    setOpenId(0);
    success();
  }), failed);
  const accept = () => {
    const id = openId;
    if (!id || early()) return;
    tap();
    return own(() => acceptOnce(id), (e) => {
      const p = acceptProblem(e);
      if (p.gone) { setHidden((h) => [...h, id]); lose(GONE); } else setSay({ text: p.text, bad: true, pay: p.pay });
    });
  };
  const decline = () => {
    if (!openId || early() || busy) return;
    const next = nextRide(rides, openId);
    setHidden((h) => [...h, openId]);
    declineOnce(openId);
    if (next) show(Number(next.id)); else close();
  };
  const sendPrice = () => {
    const id = openId;
    return run('counter', async () => {
      await counterOnce(id, price);
      last.current = null; // the new price is not news
      await look();
      setPrice(0);
      success();
    }, (e) => {
      const p = counterProblem(e);
      setSay({ text: p.text, bad: true, pay: p.pay });
    });
  };

  const setArrived = (on: boolean) => {
    const text = on && data.ride ? arrivedText(Number(data.ride.id), Date.now()) : null;
    setSaved(text);
    setDigits('');
    setSay(null);
    (text ? SecureStore.setItemAsync(ARRIVED_KEY, text) : SecureStore.deleteItemAsync(ARRIVED_KEY)).catch(() => {}); // not saved: the page still works
  };
  const start = (withPin: boolean) => {
    const ride = data.ride;
    const id = Number(ride?.id);
    if (!ride || !id || (withPin && digits.length < 4)) return;
    return run('start', async () => {
      await during(async () => {
        await startOnce(id, withPin ? digits : undefined);
        take({ ...ride, status: 'in_progress', trip_s: 0 });
      });
      success();
      setArrived(false);
    }, (e) => {
      const p = startProblem(e);
      if (view === 'pickup' && (e as { code?: string }).code === 'pin_required') setArrived(true);
      if (p.clear) setDigits('');
      setLocked(p.locked);
      setSay({ text: p.text, bad: true });
    });
  };
  const cancel = () => {
    const ride = data.ride;
    if (!ride || busy) return;
    const id = Number(ride.id);
    Alert.alert('Cancel this ride?', cancelText(ride), [
      { text: 'Keep the ride', style: 'cancel' },
      { text: 'Cancel ride', style: 'destructive', onPress: () => {
        run('cancel', () => during(async () => {
          mine.current = id;
          try { await cancelOnce(id); } catch (e) { mine.current = 0; throw e; }
        }), (e) => setSay({ text: cancelProblem(e), bad: true }));
      } },
    ]);
  };

  // An alert (want = its ride), the golden light or a restart in a trip.
  const openFrom = async (what: 'trip' | 'ride', want: number) => {
    seeking.current = true;
    const { data: d, fresh } = await look().finally(() => { seeking.current = false; });
    if (what !== 'ride' || d.state !== 'online') return;
    const r = pickRide(d.rides.filter((x) => !hidden.includes(Number(x.id))), want);
    if (r) show(Number(r.id)); else if (want && fresh) lose(GONE);
  };
  const back = (): boolean => {
    if (busy) return true;
    if (price) { setPrice(0); return true; }
    if (openId || gone) { close(); return true; }
    if (view === 'pin') { setArrived(false); return true; }
    return false;
  };

  const left = req ? timeLeft(req) : null;
  if (req && left !== null && first.current[openId] === undefined) first.current[openId] = left;
  return {
    rides, req, gone, say, price, busy, share, view, arrived, digits, locked,
    left, firstLeft: first.current[openId] || 0,
    more: req ? rides.length - 1 : rides.length,
    show: () => { const r = rides[0]; if (r) show(Number(r.id)); },
    next: () => { const r = nextRide(rides, openId); if (r) { if (openId) closed.current.add(openId); show(Number(r.id)); } },
    close, accept, own, takeOffer: (id: number, failed: (p: AcceptProblem) => void) => own(() => acceptOnce(id), (e) => failed(acceptProblem(e))), decline, sendPrice, cancel, start, openFrom, back,
    openPrice: () => { if (req) { setSay(null); setPrice(counterStart(req)); } },
    closePrice: () => setPrice(0),
    step: (way: 1 | -1) => { if (req) { tap(); setPrice((x) => counterStep(x, way, req)); } },
    arrive: () => setArrived(true),
    leavePin: () => setArrived(false),
    key: (k: string) => { if (!busy && !locked) { tap(); setSay(null); setDigits((d) => pinKey(d, k)); } },
  };
}
export type RideFlow = ReturnType<typeof useRideFlow>;
