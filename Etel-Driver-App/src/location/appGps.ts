// Who sends the position while the web Driver is open inside the app: the app or the page, never both. No React or phone modules here.
// The page asks before every position (webBridge.ts). "yes" = the app sends, the page gets the server's last answer; "no" = the page sends.
const NO_POINT_MS = 20000; // no GPS point for this long: the page takes over
const PAGE_SENT_MS = 12000; // the page sends every 5 s; for this long after its last one the app keeps quiet

export interface GpsAnswer {
  updated: boolean;
  meter: { ride_id?: number } | null;
}

export function createAppGps(now: () => number = () => Date.now()) {
  let on = false;
  let pointAt = 0;
  let staleAfter = NO_POINT_MS;
  let pageSentAt = 0;
  let last: GpsAnswer | null = null;
  const listeners = new Set<(on: boolean) => void>();
  const within = (at: number, ms: number) => at > 0 && Math.abs(now() - at) < ms;

  return {
    isOn: () => on,
    setOn(next: boolean) {
      if (next === on) return;
      on = next;
      listeners.forEach((l) => l(on));
    },
    subscribe(l: (on: boolean) => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    // The phone gives points now (so the location service runs).
    hasPoint: () => within(pointAt, staleAfter),
    // The phone gave a point. While waiting the points come slower than every 20 s with "Save mobile data".
    gotPoint(everyMs: number) {
      pointAt = now();
      staleAfter = Math.max(NO_POINT_MS, everyMs + 10000);
    },
    gotAnswer(data: unknown) {
      const d = data as GpsAnswer | null;
      if (d && d.updated) last = { updated: true, meter: d.meter || null };
    },
    // The waiting clock was switched in the page: an answer from before that is out of date.
    forgetAnswer() {
      last = null;
    },
    pageSent() {
      pageSentAt = now();
    },
    // Each server answer is given once. Given again, its old waiting time would turn the clock on the screen back.
    pageAsks(rideId: number): { on: boolean; data?: GpsAnswer } {
      if (!on || !within(pointAt, staleAfter)) return { on: false };
      pageSentAt = 0;
      const mine = last && last.meter && rideId > 0 && Number(last.meter.ride_id) === rideId ? last : null;
      if (mine) last = null;
      return { on: true, data: mine || { updated: true, meter: null } };
    },
    appMaySend(pageOnScreen: boolean, appInFront: boolean): boolean {
      if (appInFront && within(pageSentAt, PAGE_SENT_MS)) return false;
      return on || !pageOnScreen;
    },
  };
}
