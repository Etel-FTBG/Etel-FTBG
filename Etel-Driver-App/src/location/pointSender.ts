// Sends the saved points, oldest first, and removes them only after the server says OK. No React or phone modules here.
// Server: delivery/api/lib/location_batch.php. Until that file is on the server, the newest point goes the old way (as before).
import type { Point, PointQueue } from './pointQueue';
import type { TripCounts } from './tripCounts';

const BATCH = 200;
const OLD_SERVER_RETRY_MS = 10 * 60000;
const FRESH_MS = 60000; // the old action uses the time the point arrives, so an old point is not sent that way

export interface SenderDeps {
  queue: PointQueue;
  post: (action: string, body: Record<string, unknown>) => Promise<unknown>;
  now?: () => number;
  onAnswer?: (data: unknown) => void; // the server's answer to a position
  counts?: (ride: number) => TripCounts | undefined; // what the phone gave in this trip
}

export function createSender({ queue, post, now = () => Date.now(), onAnswer = () => {}, counts = () => undefined }: SenderDeps) {
  let oldServerAt = 0;
  let running: Promise<void> | null = null;

  async function sendNewest(ride: number, p: Point) {
    if (now() - p.t > FRESH_MS) return;
    const data = await post('driver_update_location', {
      lat: p.lat,
      lng: p.lng,
      accuracy: p.acc,
      ...(p.spd === null ? {} : { speed: p.spd }),
      ...(ride ? { ride_id: ride } : {}),
      ...(p.mock ? { mocked: true } : {}),
    });
    onAnswer(data);
  }

  async function sendBatch(ride: number, points: Point[]) {
    const phone = counts(ride);
    const data = await post('driver_location_batch', {
      ride_id: ride,
      sent_at: now(),
      ...(phone ? { phone } : {}),
      points: points.map((p) => ({
        id: p.t,
        ts: p.t,
        lat: p.lat,
        lng: p.lng,
        accuracy: p.acc,
        ...(p.spd === null ? {} : { speed: p.spd }),
        ...(p.mock ? { mocked: true } : {}),
      })),
    });
    onAnswer(data);
  }

  async function sendAll() {
    for (;;) {
      const { ride, points } = await queue.peek(BATCH);
      if (!points.length) return;
      const last = points[points.length - 1];
      try {
        if (!ride || (oldServerAt && now() - oldServerAt < OLD_SERVER_RETRY_MS)) await sendNewest(ride, last);
        else {
          try {
            await sendBatch(ride, points);
            oldServerAt = 0;
          } catch (e: any) {
            if (!(e?.status === 404 && /unknown action/i.test(String(e?.message)))) throw e;
            oldServerAt = now();
            await sendNewest(ride, last);
          }
        }
      } catch (e: any) {
        // Refused for good (fake GPS, or a body the server can never read): drop. Anything else: keep and try again later.
        const never = e?.code === 'fake_gps' || e?.status === 400 || e?.status === 422;
        if (!never) return;
      }
      await queue.remove(ride, points);
    }
  }

  // Never two sends at once: a second caller waits for the first.
  function flush(): Promise<void> {
    if (!running) {
      running = sendAll()
        .catch(() => {})
        .finally(() => {
          running = null;
        });
    }
    return running;
  }

  // For "End trip": wait a short time only, then say honestly whether everything went.
  async function flushWithin(ms: number): Promise<{ done: boolean; left: number }> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([flush(), new Promise<void>((r) => (timer = setTimeout(r, ms)))]);
    if (timer) clearTimeout(timer);
    const left = await queue.size();
    return { done: left === 0, left };
  }

  return { flush, flushWithin };
}
