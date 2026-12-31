// A small QR code for the driver code: no module is needed in the APK. Always version 3 with level M (up to 42 letters), byte mode (ISO/IEC 18004).
const SIZE = 29;
const DATA = 44; // data bytes
const FIX = 26; // bytes that repair a dirty or broken code
const MAX = 42;

const EXP: number[] = [];
const LOG: number[] = [];
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x;
  LOG[x] = i;
  x = x & 128 ? ((x << 1) ^ 285) : x << 1;
}
const mul = (a: number, b: number): number => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);

function repair(data: number[]): number[] {
  let gen = [1];
  for (let i = 0; i < FIX; i++) {
    const next = [...gen, 0];
    for (let j = 0; j < gen.length; j++) next[j + 1] ^= mul(gen[j], EXP[i]);
    gen = next;
  }
  const rest = [...data, ...new Array(FIX).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const f = rest[i];
    if (f) for (let j = 0; j < gen.length; j++) rest[i + j] ^= mul(gen[j], f);
  }
  return rest.slice(data.length);
}

function bytesOf(text: string): number[] {
  const bits: number[] = [];
  const put = (v: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  put(4, 4);
  put(text.length, 8);
  for (let i = 0; i < text.length; i++) put(text.charCodeAt(i), 8);
  put(0, Math.min(4, DATA * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const out: number[] = [];
  for (let i = 0; i < bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 236; out.length < DATA; pad = pad === 236 ? 17 : 236) out.push(pad);
  return [...out, ...repair(out)];
}

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0, (_x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function draw(bytes: number[], mask: number): boolean[][] {
  const at: (boolean | null)[][] = Array.from({ length: SIZE }, () => new Array(SIZE).fill(null));
  const set = (x: number, y: number, on: boolean) => { if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) at[y][x] = on; };
  // the three big squares with their white line
  for (const [cx, cy] of [[3, 3], [SIZE - 4, 3], [3, SIZE - 4]]) {
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const far = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, far !== 2 && far !== 4); }
  }
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(22 + x, 22 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); // the small square
  for (let i = 8; i < SIZE - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
  // level M (00) and the mask, written twice
  let rest = mask;
  for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >> 9) * 0x537);
  const info = ((mask << 10) | rest) ^ 0x5412;
  const bit = (i: number) => ((info >> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) set(8, i, bit(i));
  set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(SIZE - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, SIZE - 15 + i, bit(i));
  set(8, SIZE - 8, true);
  // the bytes, in two columns up and down from the right
  let n = 0;
  for (let right = SIZE - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const up = ((right + 1) & 2) === 0;
    for (let v = 0; v < SIZE; v++) for (let j = 0; j < 2; j++) {
      const x = right - j;
      const y = up ? SIZE - 1 - v : v;
      if (at[y][x] !== null) continue;
      const on = n < bytes.length * 8 && ((bytes[n >> 3] >> (7 - (n & 7))) & 1) === 1;
      n++;
      at[y][x] = on !== MASKS[mask](x, y);
    }
  }
  return at as boolean[][];
}

// How hard it is to read: long lines, 2 x 2 blocks, and too dark or too light. The lowest wins.
function hard(q: boolean[][]): number {
  let bad = 0;
  let dark = 0;
  for (let a = 0; a < SIZE; a++) {
    for (const get of [(b: number) => q[a][b], (b: number) => q[b][a]]) {
      let run = 0;
      for (let b = 0; b < SIZE; b++) {
        run = b && get(b) === get(b - 1) ? run + 1 : 1;
        if (run === 5) bad += 3; else if (run > 5) bad++;
      }
    }
    for (let b = 0; b < SIZE; b++) {
      if (q[a][b]) dark++;
      if (a && b && q[a][b] === q[a - 1][b] && q[a][b] === q[a][b - 1] && q[a][b] === q[a - 1][b - 1]) bad += 3;
    }
  }
  return bad + 10 * Math.floor(Math.abs((dark * 20) / (SIZE * SIZE) - 10));
}

// Rows of dark (true) and light places. null = nothing to write, not plain letters, or too long.
export function qrRows(text: string): boolean[][] | null {
  if (!text || text.length > MAX || /[^\x20-\x7e]/.test(text)) return null;
  const bytes = bytesOf(text);
  let best: boolean[][] | null = null;
  let least = Infinity;
  for (let m = 0; m < 8; m++) {
    const q = draw(bytes, m);
    const h = hard(q);
    if (h < least) { least = h; best = q; }
  }
  return best;
}
