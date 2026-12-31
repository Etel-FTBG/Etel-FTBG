// Run: node tests/pointQueue.test.js (needs `npm ci`). The queue of GPS points on the phone and the sender (real files, pretend storage and server).
const { load, checker } = require('./helpers/loadTs');
const Q = load('src/location/pointQueue.ts');
const S = load('src/location/pointSender.ts', { './pointQueue': Q });
const t = checker();
const disk = () => { const m = new Map(); return { m, get: async (k) => (m.has(k) ? m.get(k) : null), set: async (k, v) => { m.set(k, v); }, del: async (k) => { m.delete(k); } }; };
const NOW = 1800000000000;
const pt = (i, ride = 7, extra = {}) => ({ t: NOW + i * 5000, lat: 7.05 + i / 10000, lng: 38.49, acc: 8, spd: 8, mock: false, ride, ...extra });
const many = (n, ride, from = 0) => Array.from({ length: n }, (_, i) => pt(from + i, ride));

(async () => {
  // --- the queue
  const kv = disk(); let q = Q.createPointQueue(kv);
  await q.add(many(60, 7), 7);
  t.ok('all points of a batch are kept, not only the last', (await q.size()) === 60);
  t.ok('every stored value is small enough for the secure store', [...kv.m.values()].every((v) => v.length <= 2048), Math.max(...[...kv.m.values()].map((v) => v.length)));
  q = Q.createPointQueue(kv);                                   // the app was killed and started again
  let head = await q.peek(200);
  t.ok('the points survive a restart, oldest first, with speed and time', head.points.length === 60 && head.ride === 7 && head.points[0].t === NOW && head.points[0].spd === 8, JSON.stringify(head.points[0]));
  await q.remove(7, head.points.slice(0, 25));
  t.ok('only the confirmed points are removed', (await q.size()) === 35 && (await q.peek(200)).points[0].t === NOW + 25 * 5000);
  await Promise.all([q.add([pt(70)], 7), q.add([pt(71)], 7), q.add([pt(72)], 7)]);
  t.ok('writes at the same time lose nothing', (await q.size()) === 38);
  await q.clear();
  t.ok('clear empties it and leaves no point on the phone', (await q.size()) === 0 && ![...kv.m.keys()].some((k) => /_c\d/.test(k)));
  await q.add([pt(1, 0), pt(2, 0), pt(3, 0)], 0);
  t.ok('while only waiting, just the newest position is kept', (await q.size()) === 1 && (await q.peek(200)).points[0].t === NOW + 3 * 5000);
  const small = Q.createPointQueue(disk(), { max: 100, perChunk: 20 });
  await small.add(many(50, 5), 9);                              // an older trip
  await small.add(many(90, 9, 100), 9);                         // the running trip
  const left = []; for (;;) { const h = await small.peek(200); if (!h.points.length) break; left.push(...h.points); await small.remove(h.ride, h.points); }
  t.ok('the size is limited and the running trip is kept', left.length === 100 && left.filter((p) => p.ride === 9).length === 90, left.length);

  // --- the sender
  const log = []; let answer = async () => ({ updated: true, meter: { traveled_km: 1 }, used: 1 });
  const make = async (points, running = 7) => { const queue = Q.createPointQueue(disk()); await queue.add(points, running); log.length = 0;
    let now = points.length ? points[points.length - 1].t + 1000 : NOW;
    const s = S.createSender({ queue, now: () => now, post: async (a, b) => { log.push({ a, b }); return answer(a, b); } });
    return { queue, s, later: (ms) => { now += ms; } }; };
  const fail = (status, code, message = 'x') => async () => { const e = new Error(message); e.status = status; e.code = code; throw e; };

  let x = await make(many(450, 7, 0));
  await x.s.flush();
  t.ok('sent in batches of at most 200, oldest first', log.length === 3 && log.every((c) => c.a === 'driver_location_batch' && c.b.ride_id === 7) && log[0].b.points.length === 200 && log[2].b.points.length === 50 && log[0].b.points[0].ts === NOW);
  const p0 = log[0].b.points[0];
  t.ok('each point has id, ts, place, accuracy and speed; sent_at is the phone clock', p0.id === NOW && p0.lat && p0.lng && p0.accuracy === 8 && p0.speed === 8 && !('mocked' in p0) && log[0].b.sent_at > NOW);
  t.ok('removed after the server said OK', (await x.queue.size()) === 0);

  answer = fail(0, 'network'); x = await make(many(5, 7)); await x.s.flush();
  t.ok('no network: every point stays', (await x.queue.size()) === 5);
  answer = fail(500); x = await make(many(5, 7)); await x.s.flush();
  t.ok('a server error: every point stays', (await x.queue.size()) === 5);
  answer = fail(403, 'fake_gps'); x = await make(many(5, 7)); await x.s.flush();
  t.ok('refused as fake GPS: those points are dropped', (await x.queue.size()) === 0);
  answer = fail(403); x = await make(many(5, 7)); await x.s.flush();
  t.ok('any other refusal keeps them', (await x.queue.size()) === 5);
  answer = fail(422); x = await make(many(5, 7)); await x.s.flush();
  t.ok('points the server can never accept are dropped', (await x.queue.size()) === 0);

  answer = async (a) => { if (a === 'driver_location_batch') return fail(404, undefined, 'Unknown action: driver_location_batch')(); return { updated: true, meter: null }; };
  x = await make(many(5, 7)); await x.s.flush();
  t.ok('old server (not uploaded yet): the newest point goes the old way, as today', log.length === 2 && log[1].a === 'driver_update_location' && log[1].b.ride_id === 7 && log[1].b.speed === 8 && log[1].b.lat === many(5, 7)[4].lat, JSON.stringify(log[1]));
  t.ok('and the queue does not grow', (await x.queue.size()) === 0);
  await x.queue.add([pt(6)], 7); log.length = 0; x.later(10000); await x.s.flush();
  t.ok('it does not ask an old server for the batch every time', log.length === 1 && log[0].a === 'driver_update_location');
  await x.queue.add([pt(7)], 7); log.length = 0; x.later(11 * 60000); await x.s.flush();
  t.ok('but tries the batch again later (after the upload), and does not send a stale point', log.length === 1 && log[0].a === 'driver_location_batch', JSON.stringify(log));

  answer = async () => ({ updated: true, meter: null });
  x = await make([pt(1, 0, { mock: true })], 0); await x.s.flush();
  t.ok('with no trip the newest position goes the old way (as today), with the fake GPS flag', log.length === 1 && log[0].a === 'driver_update_location' && !('ride_id' in log[0].b) && log[0].b.mocked === true);

  let release; answer = () => new Promise((res) => { release = res; });
  x = await make(many(5, 7)); const a = x.s.flush(); const b = x.s.flush();
  const w = await x.s.flushWithin(30);
  t.ok('End trip waits only a short time, then says what is left', w.done === false && w.left === 5, JSON.stringify(w));
  release({ updated: true }); await a; await b;
  t.ok('two flushes at once send once', log.length === 1);
  answer = async () => ({ updated: true }); x = await make(many(5, 7)); const w2 = await x.s.flushWithin(1000);
  t.ok('End trip says done when everything was sent', w2.done === true && w2.left === 0);

  // --- the phone hands over an older point after a newer one (screen off)
  let go; answer = () => new Promise((res) => { go = res; });
  x = await make([pt(1), pt(3)]); const f = x.s.flush();
  while (!go) await new Promise((r) => setTimeout(r, 1));
  await x.queue.add([pt(2)], 7);                                // while the first two are on their way
  const first = go; go = null; answer = async () => ({ updated: true }); first({ updated: true }); await f;
  t.ok('an older point saved during a send is sent too, not thrown away', log.length === 2 && log[1].b.points.length === 1 && log[1].b.points[0].ts === pt(2).t, JSON.stringify(log.map((c) => c.b.points.map((p) => p.ts))));
  x = await make([pt(3), pt(1), pt(2)]); await x.s.flush();
  t.ok('a batch goes in the order of time, once', log.length === 1 && log[0].b.points.map((p) => p.ts).join() === [pt(1).t, pt(2).t, pt(3).t].join());

  // --- how many points the phone gave
  const C = load('src/location/tripCounts.ts', { './pointQueue': Q });
  const ck = disk(); let c = C.createTripCounts(ck);
  await c.add(7, [1000, 2000, 5000], true); await c.add(7, [3000], true); await c.add(7, [6000, 7000], false); await c.add(0, [8000], true);
  t.ok('counts what the phone gave, what is sent from here, and what came late', JSON.stringify(c.of(7)) === JSON.stringify({ got: 6, kept: 4, older: 1 }), JSON.stringify(c.of(7)));
  t.ok('nothing for another trip or no trip', c.of(8) === undefined && c.of(0) === undefined);
  c = C.createTripCounts(ck); await c.add(7, [9000], true);
  t.ok('goes on after a restart', c.of(7).got === 7);
  await c.add(8, [9500], true);
  t.ok('a new trip starts from 0', c.of(8).got === 1 && c.of(7) === undefined);
  const broken = C.createTripCounts({ get: async () => { throw new Error('x'); }, set: async () => { throw new Error('x'); }, del: async () => {} });
  await broken.add(7, [1, 2, 3, 4, 5, 6, 7], true);
  t.ok('a broken store does not stop a point', broken.of(7).got === 7);
  log.length = 0; const cq = Q.createPointQueue(disk()); await cq.add([pt(1)], 7);
  await S.createSender({ queue: cq, now: () => NOW, counts: (r) => (r === 7 ? { got: 9, kept: 8, older: 1 } : undefined), post: async (a2, b2) => { log.push(b2); return { updated: true }; } }).flush();
  t.ok('the totals go with the batch', JSON.stringify(log[0].phone) === JSON.stringify({ got: 9, kept: 8, older: 1 }));
  t.end();
})();
