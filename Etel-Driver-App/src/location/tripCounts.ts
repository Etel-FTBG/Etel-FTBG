// How many GPS points the phone gave during the running trip, so the owner can see where a hole comes from: the phone, or the way to the
// server. Sent with every batch as totals, so a lost answer changes nothing. No React or phone modules here.
import type { KV } from './pointQueue';

export interface TripCounts {
  got: number; // points the phone gave
  kept: number; // of these, saved to be sent (the web page sends the others itself)
  older: number; // came after a newer point
}

const KEY = 'etel_trip_counts';
const SAVE_EVERY = 6; // points between two writes: a killed app forgets at most half a minute

export function createTripCounts(kv: KV) {
  let ride = 0;
  let c: TripCounts = { got: 0, kept: 0, older: 0 };
  let newest = 0;
  let unsaved = 0;
  let loading: Promise<void> | null = null;

  async function load() {
    try {
      const s = JSON.parse((await kv.get(KEY)) || 'null');
      if (s && Number(s.ride) > 0) {
        ride = Number(s.ride);
        c = { got: Number(s.got) || 0, kept: Number(s.kept) || 0, older: Number(s.older) || 0 };
      }
    } catch {
      // unreadable: count from 0
    }
  }

  return {
    // `kept` = these points were put in the queue. Never throws: counting must not stop a point.
    async add(forRide: number, times: number[], kept: boolean): Promise<void> {
      if (!forRide || !times.length) return;
      if (!loading) loading = load();
      await loading;
      if (ride !== forRide) {
        ride = forRide;
        c = { got: 0, kept: 0, older: 0 };
        newest = 0;
      }
      for (const t of times) {
        c.got++;
        if (kept) c.kept++;
        if (t < newest) c.older++;
        else newest = t;
      }
      unsaved += times.length;
      if (unsaved < SAVE_EVERY) return;
      unsaved = 0;
      await kv.set(KEY, JSON.stringify({ ride, ...c })).catch(() => {});
    },
    async clear(): Promise<void> {
      ride = 0;
      loading = Promise.resolve();
      await kv.del(KEY).catch(() => {});
    },
    of: (forRide: number): TripCounts | undefined => (forRide && ride === forRide ? { ...c } : undefined),
  };
}
