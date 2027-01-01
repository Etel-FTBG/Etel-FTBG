// Navigation on ETEL's own map: the road from the server as points, where the driver is on it, the next turn. No React and no phone modules,
// so tests can load it. Nothing here counts kilometres for a bill or a price: it only guides the driver.
export interface Point { lat: number; lng: number }
export interface Step extends Point { m: number; turn: string }
export interface Turn { word: string; icon: 'arrow-back' | 'arrow-forward' | 'return-down-back' | 'sync' }
export interface Way { line: Point[]; cum: number[]; turns: (Turn & { at: number })[]; min: number }
export interface Guide { off: number; bearing: number; turn: string; icon: Turn['icon'] | 'arrow-up'; inM: number; leftKm: number; min: number }

// The "encoded polyline" of Google.
export function decode(text: string | undefined): Point[] {
  const out: Point[] = [];
  let i = 0, lat = 0, lng = 0;
  const s = text || '';
  const next = () => {
    let result = 0, shift = 0, b = 0;
    do {
      b = s.charCodeAt(i++) - 63;
      result |= (b & 31) << shift;
      shift += 5;
    } while (b >= 32 && i < s.length);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (i < s.length) {
    lat += next();
    lng += next();
    out.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return out;
}

const DEG = 111195; // metres in one degree
// Metres east and north of `from` (good enough inside a city).
const flat = (from: Point, to: Point) => ({ x: (to.lng - from.lng) * DEG * Math.cos((from.lat * Math.PI) / 180), y: (to.lat - from.lat) * DEG });
const dist = (a: Point, b: Point) => { const d = flat(a, b); return Math.hypot(d.x, d.y); };

// The nearest place of the line: how far away it is, how far along the line, and which way the line goes there.
function on(line: Point[], cum: number[], at: Point) {
  let best = { off: Infinity, along: 0, bearing: 0 };
  for (let i = 0; i + 1 < line.length; i++) {
    const a = flat(at, line[i]), b = flat(at, line[i + 1]);
    const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy;
    const k = len > 0 ? Math.max(0, Math.min(1, -(a.x * dx + a.y * dy) / len)) : 0;
    const off = Math.hypot(a.x + k * dx, a.y + k * dy);
    if (off < best.off) best = { off, along: cum[i] + k * Math.sqrt(len), bearing: ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360 };
  }
  return best;
}

// Which turns are said. Going on is not a turn.
export function turnOf(m: string): Turn | null {
  if (/UTURN/.test(m)) return { word: 'Make a U-turn', icon: 'return-down-back' };
  if (/ROUNDABOUT/.test(m)) return { word: 'Enter the roundabout', icon: 'sync' };
  const side = /LEFT/.test(m) ? 'left' : /RIGHT/.test(m) ? 'right' : '';
  if (!side) return null;
  const keep = /SLIGHT|FORK|RAMP|KEEP/.test(m);
  return { word: (keep ? 'Keep ' : 'Turn ') + side, icon: side === 'left' ? 'arrow-back' : 'arrow-forward' };
}

export function prepare(line: Point[], steps: Step[], min: number): Way | null {
  if (line.length < 2) return null;
  const cum = [0];
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + dist(line[i - 1], line[i]));
  const turns: Way['turns'] = [];
  for (const s of steps || []) {
    const turn = turnOf(String(s.turn || ''));
    if (turn) turns.push({ ...turn, at: on(line, cum, s).along });
  }
  return { line, cum, turns, min };
}

export function guide(way: Way, at: Point): Guide {
  const here = on(way.line, way.cum, at);
  const whole = way.cum[way.cum.length - 1];
  const left = Math.max(0, whole - here.along);
  const next = way.turns.find((x) => x.at > here.along + 10);
  return {
    off: here.off,
    bearing: here.bearing > 359 ? 0 : here.bearing,
    turn: next ? next.word : '',
    icon: next ? next.icon : 'arrow-up',
    inM: next ? next.at - here.along : left,
    leftKm: left / 1000,
    min: Math.max(1, Math.ceil(whole > 0 ? (way.min * left) / whole : 0)),
  };
}

export const distText = (m: number): string => (m < 995 ? Math.max(10, Math.round(m / 10) * 10) + ' m' : (m / 1000).toFixed(1) + ' km');

// Google charges for each ask: a new road only after two positions away from it, and not more often than each 20 s.
export const OFF_M = 60;
export const askAgain = (offCount: number, sinceMs: number): boolean => offCount >= 2 && sinceMs >= 20000;
export const retryIn = (reason: string): number => (['off', 'limit', 'group', 'no_place'].includes(reason) ? 300000 : 30000);
