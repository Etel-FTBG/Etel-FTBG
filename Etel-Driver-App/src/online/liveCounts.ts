import { boot, getToken } from '../api/client';
import { isOnline } from './onlineState';

// What is going on for this account right now: live trips, new ride requests, new orders and deliveries in progress.
// One small server call (hub_counts). It feeds the golden light's counts while the user is outside the app.
export interface LiveCounts {
  trips: number;
  requests: number;
  orders: number;
  deliveries: number;
  total: number;
}

const ZERO: LiveCounts = { trips: 0, requests: 0, orders: 0, deliveries: 0, total: 0 };
const MIN_GAP_MS = 12000;
// A driver who is online waits for requests: ask again every few seconds (the background location tick comes every 5 s).
const ONLINE_GAP_MS = 4000;

let counts: LiveCounts = ZERO;
let lastFetch = 0;
let inflight = false;
let answered = false; // the server has answered at least once, so zero means zero
const listeners = new Set<(c: LiveCounts) => void>();

function set(next: LiveCounts) {
  if (
    next.trips === counts.trips &&
    next.requests === counts.requests &&
    next.orders === counts.orders &&
    next.deliveries === counts.deliveries
  ) {
    return;
  }
  counts = next;
  listeners.forEach((l) => l(getCounts()));
}

// Only real numbers from the server (hub_counts). There are no sample numbers.
export function getCounts(): LiveCounts {
  return counts;
}

export function subscribeCounts(l: (c: LiveCounts) => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function hasCounts(): boolean {
  return answered;
}

export function resetCounts(): void {
  answered = false;
  lastFetch = 0;
  set(ZERO);
}

// Safe to call often (the background location tick calls it every few seconds): it only asks the server again after
// MIN_GAP_MS, and never overlaps itself.
export async function refreshCounts(force = false): Promise<LiveCounts> {
  if (inflight) return counts;
  if (!force && Date.now() - lastFetch < (isOnline() ? ONLINE_GAP_MS : MIN_GAP_MS)) return counts;
  if (!(await getToken())) {
    set(ZERO);
    return counts;
  }
  inflight = true;
  lastFetch = Date.now();
  try {
    const r = await boot<Partial<LiveCounts>>('hub_counts');
    const n = (v: unknown) => (typeof v === 'number' && v > 0 ? Math.floor(v) : 0);
    const next = { trips: n(r.trips), requests: n(r.requests), orders: n(r.orders), deliveries: n(r.deliveries), total: 0 };
    next.total = next.trips + next.requests + next.orders + next.deliveries;
    answered = true;
    set(next);
  } catch {
    // offline or a hiccup: keep showing the last known counts
  } finally {
    inflight = false;
  }
  return counts;
}
