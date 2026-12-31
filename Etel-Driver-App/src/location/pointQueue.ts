// The GPS points saved on the phone until the server has them. No React or phone modules here, so tests can load it.
// Stored in small pieces (the secure store wants short values): an index of piece ids, and each piece a short list of points.

export interface KV {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  del(key: string): Promise<void>;
}

export interface Point {
  t: number; // phone clock, ms
  lat: number;
  lng: number;
  acc: number;
  spd: number | null; // m/s as the GPS chip reports it
  mock: boolean;
  ride: number; // 0 = no trip
}

const INDEX = 'etel_pq_index';
const PIECE = 'etel_pq_c';

type Row = [number, number, number, number, number | null, 0 | 1, number];
const toRow = (p: Point): Row => [p.t, Math.round(p.lat * 1e6) / 1e6, Math.round(p.lng * 1e6) / 1e6, Math.round(p.acc), p.spd === null ? null : Math.round(p.spd * 10) / 10, p.mock ? 1 : 0, p.ride];
const fromRow = (r: Row): Point => ({ t: r[0], lat: r[1], lng: r[2], acc: r[3], spd: r[4], mock: r[5] === 1, ride: r[6] });

export function createPointQueue(kv: KV, opts: { max?: number; perChunk?: number } = {}) {
  const max = opts.max ?? 2000; // almost 3 hours of a trip with no internet at all
  const perChunk = opts.perChunk ?? 25;
  let pieces: { id: number; pts: Point[] }[] | null = null;
  let nextId = 1;
  let tail: Promise<unknown> = Promise.resolve();

  // One change at a time: the background task and a screen may call at the same moment.
  function locked<T>(fn: () => Promise<T>): Promise<T> {
    const run = tail.then(fn, fn);
    tail = run.catch(() => {});
    return run;
  }

  async function load() {
    if (pieces) return pieces;
    const loaded: { id: number; pts: Point[] }[] = [];
    let ids: number[] = [];
    try {
      ids = JSON.parse((await kv.get(INDEX)) || '[]');
    } catch {
      ids = [];
    }
    for (const id of ids) {
      nextId = Math.max(nextId, id + 1);
      try {
        const rows: Row[] = JSON.parse((await kv.get(PIECE + id)) || '[]');
        if (rows.length) loaded.push({ id, pts: rows.map(fromRow) });
      } catch {
        // a damaged piece is left out; the others still go
      }
    }
    pieces = loaded;
    return loaded;
  }

  // Writes the changed pieces, then the index, then removes the empty ones.
  async function save(changed: Set<number>) {
    const all = pieces!;
    for (const p of all) if (p.pts.length && changed.has(p.id)) await kv.set(PIECE + p.id, JSON.stringify(p.pts.map(toRow)));
    pieces = all.filter((p) => p.pts.length);
    await kv.set(INDEX, JSON.stringify(pieces.map((p) => p.id)));
    for (const p of all) if (!p.pts.length) await kv.del(PIECE + p.id);
  }

  const count = () => pieces!.reduce((n, p) => n + p.pts.length, 0);

  function drop(changed: Set<number>, match: (p: Point) => boolean, limit = Infinity) {
    for (const piece of pieces!) {
      for (let i = 0; i < piece.pts.length && limit > 0; ) {
        if (match(piece.pts[i])) {
          piece.pts.splice(i, 1);
          changed.add(piece.id);
          limit--;
        } else i++;
      }
    }
  }

  return {
    add: (points: Point[], runningRide: number) =>
      locked(async () => {
        await load();
        const changed = new Set<number>();
        // With no trip only the newest position matters: the older ones are thrown away.
        const waiting = points.filter((p) => !p.ride);
        const rest = points.filter((p) => p.ride);
        if (waiting.length) drop(changed, (p) => !p.ride);
        for (const p of rest.concat(waiting.slice(-1))) {
          let last = pieces![pieces!.length - 1];
          if (!last || last.pts.length >= perChunk) {
            last = { id: nextId++, pts: [] };
            pieces!.push(last);
          }
          last.pts.push(p);
          changed.add(last.id);
        }
        // Full: the oldest points of other trips go first, the running trip's only when nothing else is left.
        const over = count() - max;
        if (over > 0) drop(changed, (p) => p.ride !== runningRide, over);
        const still = count() - max;
        if (still > 0) drop(changed, () => true, still);
        await save(changed);
      }),
    // The oldest points of one trip, at most `limit`, by the time they were taken (the phone may hand over an older one later). Nothing is removed here.
    peek: (limit: number) =>
      locked(async () => {
        await load();
        const byTime = (points: Point[]) => points.sort((a, b) => a.t - b.t);
        const out: Point[] = [];
        let ride: number | null = null;
        for (const piece of pieces!) {
          for (const p of piece.pts) {
            if (ride === null) ride = p.ride;
            if (p.ride !== ride || out.length >= limit) return { ride: ride as number, points: byTime(out) };
            out.push(p);
          }
        }
        return { ride: ride ?? 0, points: byTime(out) };
      }),
    // Called only after the server has said OK (or said it will never take them).
    // Exactly these points: an older one may have been saved while they were on their way.
    remove: (ride: number, sent: Point[]) =>
      locked(async () => {
        await load();
        const changed = new Set<number>();
        const times = new Set(sent.map((p) => p.t));
        drop(changed, (p) => p.ride === ride && times.has(p.t));
        await save(changed);
      }),
    size: () =>
      locked(async () => {
        await load();
        return count();
      }),
    clear: () =>
      locked(async () => {
        await load();
        for (const p of pieces!) await kv.del(PIECE + p.id);
        await kv.del(INDEX);
        pieces = [];
      }),
  };
}

export type PointQueue = ReturnType<typeof createPointQueue>;
