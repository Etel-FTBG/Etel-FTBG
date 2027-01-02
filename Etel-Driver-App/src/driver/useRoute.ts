import { useEffect, useRef, useState } from 'react';
import * as Location from 'expo-location';
import { boot } from '../api/client';
import { askAgain, decode, Guide, guide, OFF_M, Point, prepare, retryIn, Step, Way } from './navLogic';

interface Answer { route: { leg: string; line: string; min: number; steps: Step[] } | null; reason: string }

// The road of the running trip (orderId: a courier's delivery instead of the driver's ride). key = trip + leg + destination ('' = no trip to guide). The position is only watched for the screen here;
// the kilometres of the trip come from the app's GPS task, as before.
export function useRoute(key: string, leg: 'pickup' | 'dropoff', mayRead: boolean, orderId = 0): { pos: Point | null; way: Way | null; guide: Guide | null } {
  const [pos, setPos] = useState<Point | null>(null);
  const [got, setGot] = useState<{ key: string; way: Way } | null>(null);
  const ask = useRef({ key: '', busy: false, at: 0, wait: 0, off: 0 });

  useEffect(() => {
    if (!key || !mayRead) return;
    let on = true;
    let sub: Location.LocationSubscription | null = null;
    Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 5, timeInterval: 3000 }, (l) => { if (on) setPos({ lat: l.coords.latitude, lng: l.coords.longitude }); })
      .then((s) => { if (on) sub = s; else s.remove(); }).catch(() => {});
    return () => { on = false; sub?.remove(); };
  }, [!!key, mayRead]);

  const way = got && got.key === key ? got.way : null;
  const now = way && pos ? guide(way, pos) : null;

  useEffect(() => {
    if (!key || !pos) return;
    const a = ask.current;
    if (a.key !== key) Object.assign(a, { key, busy: false, at: 0, wait: 0, off: 0 });
    if (a.busy) return;
    const since = Date.now() - a.at;
    if (way) {
      a.off = now && now.off > OFF_M ? a.off + 1 : 0;
      if (!askAgain(a.off, since)) return;
    } else if (since < a.wait) return;
    a.busy = true;
    a.at = Date.now();
    a.off = 0;
    (orderId
      ? boot<Answer>('courier_get_route', { order_id: orderId, lat: pos.lat, lng: pos.lng })
      : boot<Answer>('driver_get_route', { lat: pos.lat, lng: pos.lng }))
      .then((r) => {
        if (ask.current.key !== key) return;
        const road = r?.route && r.route.leg === leg ? prepare(decode(r.route.line), r.route.steps, r.route.min) : null;
        if (road) setGot({ key, way: road });
        else a.wait = retryIn(r?.reason || 'failed');
      })
      .catch(() => { a.wait = retryIn('failed'); }) // an older server, or no internet: the other map app stays on the screen
      .finally(() => { if (ask.current.key === key) a.busy = false; });
  }, [key, pos]);

  return { pos: key ? pos : null, way, guide: now };
}
