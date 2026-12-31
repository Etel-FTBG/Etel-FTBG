// The rules of the native Driver Home (pictures ND1 and driver-1). No React and no phone modules here, so tests can load them.
// The server decides: online, trip, money, debt limit. This file only turns its answers into words and shapes.
export type HomeState = 'loading' | 'offline' | 'online' | 'trip';
export type WebPage = 'requests' | 'pull' | 'money' | 'chats' | 'profile' | 'topup' | 'group' | 'hail' | 'ridechat';

export interface BusyArea { lat: number; lng: number; level?: string; requests?: number; waiting?: number; idle_drivers?: number; distance_km?: number | null; area?: string }
export interface Hex { q: number; r: number; heat?: number }
export interface Debt { owed: number; limit: number; blocked: boolean }

const TRIP = ['accepted', 'in_progress', 'arrived'];
export function homeState(driver: { online?: unknown } | null | undefined, ride: { status?: string } | null | undefined): HomeState {
  if (!driver) return 'loading';
  if (ride && TRIP.includes(String(ride.status))) return 'trip';
  return Number(driver.online) === 1 ? 'online' : 'offline';
}

// After a restart of the app or the phone.
export function resumeTo(s: HomeState): 'trip' | 'home' | null {
  return s === 'trip' ? 'trip' : s === 'online' ? 'home' : null;
}

// The answer to a write did not come (no internet, time-out, a broken gateway): it may have worked. Ask the state, never send it again.
export function noAnswer(e: unknown): boolean {
  const s = (e as { status?: unknown } | null)?.status;
  return typeof s === 'number' && (s === 0 || s >= 500);
}

export function birr(n: unknown): string {
  return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
export function hoursText(h: unknown, unit: string): string {
  const m = Math.round((Number(h) || 0) * 60);
  if (m <= 0) return '-';
  return Math.floor(m / 60) + ' ' + unit + ' ' + String(m % 60).padStart(2, '0');
}
export function ratingText(r: unknown): string {
  const n = Number(r) || 0;
  return n > 0 ? n.toFixed(1) : '-';
}

export interface DebtView { owed: number; limit: number; part: number; level: 'ok' | 'warn' | 'blocked'; pay: boolean }
// "Cash trips are paused" comes only from the server's `blocked`. A limit of 0 = the rule is off.
export function debtView(d: Debt | null | undefined): DebtView | null {
  if (!d) return null;
  const owed = Number(d.owed) || 0;
  const limit = Number(d.limit) || 0;
  if (!(limit > 0)) return null;
  const level = d.blocked ? 'blocked' : owed * 5 >= limit * 4 ? 'warn' : 'ok';
  return { owed, limit, part: Math.max(0, Math.min(1, owed / limit)), level, pay: owed > 0 || !!d.blocked };
}

export function busyNames(areas: Partial<BusyArea>[] | null | undefined): string {
  const names: string[] = [];
  for (const a of areas || []) {
    if ((a.level === 'high' || a.level === 'med') && a.area && !names.includes(a.area)) names.push(a.area);
  }
  return names.slice(0, 2).join(', ');
}
export const areaLevel = (l: string | undefined): string => (l === 'high' ? 'Busy' : l === 'med' ? 'Getting busy' : 'A little busy');

export function newRides(list: { id: number | string }[], seen: Set<number>): number[] {
  return list.map((r) => Number(r.id)).filter((id) => id > 0 && !seen.has(id));
}

// The busy cells on the map: the same cells and numbers as api/lib/hexgrid.php and js/driver-demand.js.
const LAT0 = 7.0621;
const LNG0 = 38.4761;
const EARTH = 6371000;
const deg = (rad: number) => (rad * 180) / Math.PI;
export function hexCorners(q: number, r: number, size: number): { latitude: number; longitude: number }[] {
  const cx = size * 1.5 * q;
  const cy = size * ((Math.sqrt(3) / 2) * q + Math.sqrt(3) * r);
  const cos0 = Math.cos((LAT0 * Math.PI) / 180);
  return [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (Math.PI / 3) * i;
    return { latitude: LAT0 + deg((cy + size * Math.sin(a)) / EARTH), longitude: LNG0 + deg((cx + size * Math.cos(a)) / (cos0 * EARTH)) };
  });
}
const heatOf = (h: unknown) => Math.max(0, Math.min(1, Number(h) || 0));
export function heatGold(heat: unknown, alpha: number): string {
  const h = heatOf(heat);
  const c = [[154, 255], [122, 226], [30, 122]].map(([lo, hi]) => Math.round(lo + (hi - lo) * h));
  return 'rgba(' + c.join(',') + ',' + alpha + ')';
}
export function hexLook(heat: unknown): { fill: string; line: string; width: number } {
  const h = heatOf(heat);
  return { fill: heatGold(h, Math.round((0.12 + 0.5 * h) * 100) / 100), line: h >= 0.8 ? '#D9A514' : heatGold(h, 1), width: 1 + Math.round(2 * h) };
}

// The five tabs. A tab that is not native yet opens its page in the web Driver.
export const TABS: { key: string; label: string; icon: string; page: WebPage | null }[] = [
  { key: 'home', label: 'Home', icon: 'home-outline', page: null },
  { key: 'offers', label: 'Offers', icon: 'flash-outline', page: null },
  { key: 'money', label: 'Money', icon: 'wallet-outline', page: null },
  { key: 'chats', label: 'Chats', icon: 'chatbox-outline', page: null },
  { key: 'profile', label: 'Profile', icon: 'person-outline', page: 'profile' },
];
// Pages that are native now: the Money tab opens on this one. null = still a page of the web Driver.
export type MoneyPageKey = 'week' | 'topup' | 'cashout' | 'statement' | 'tips' | 'fuel';
export const moneyPage = (page: WebPage): MoneyPageKey | null => (page === 'money' ? 'week' : page === 'topup' ? 'topup' : null);

export type NativeTab = 'home' | 'offers' | 'money' | 'chats';
export interface NativePage { tab: NativeTab; page: string }
const NATIVE: Partial<Record<WebPage, NativePage>> = {
  pull: { tab: 'offers', page: 'list' },
  group: { tab: 'offers', page: 'group' },
  chats: { tab: 'chats', page: 'list' },
  hail: { tab: 'home', page: 'code' },
};
// Where a page is in the native Driver. null = it opens in the web Driver.
export function nativePage(page: WebPage): NativePage | null {
  const m = moneyPage(page);
  return m ? { tab: 'money', page: m } : NATIVE[page] || null;
}

// The script that opens a page inside the web Driver. The page's own code loads after the first paint, so it waits for it (at most 20 s).
const PAGES: Record<WebPage, [string, string]> = {
  requests: ['requests', ''],
  pull: ['pull', ''],
  money: ['money', ''],
  chats: ['chats', ''],
  profile: ['profile', ''],
  topup: ['money', "window.openEtelMoneyTopup&&(window.openEtelMoneyTopup(),1)"],
  group: ['requests', "(b=document.querySelector('#d2-home [data-a=\"group\"]'))&&(b.click(),1)"],
  hail: ['requests', "(b=document.querySelector('#hc-card [data-a=\"big\"]'))&&(b.click(),1)"],
  // RideChat is a `const` of the page: it is not on `window`.
  ridechat: ['requests', "typeof RideChat==='object'&&window.DRV&&DRV.activeRide&&(RideChat.open(DRV.activeRide.id,'driver'),1)"],
};
export function pageScript(page: string | undefined): string {
  if (!page || !Object.prototype.hasOwnProperty.call(PAGES, page)) return '';
  const [tab, then] = PAGES[page as WebPage];
  return `(function(n,on,b){(function go(){try{if(!on&&typeof window.switchPage==='function'&&document.getElementById('page-${tab}')){on=1;window.switchPage('${tab}');}if(on&&(${then || '1'}))return;}catch(e){}if(n-->0)setTimeout(go,250);})();})(80);`;
}

// The map guard. A map can stop the whole app (for example an APK built without its key). So a try is saved before the map opens and
// cleared when the map is ready or the screen closes. Two tries left over in a row on one APK = the web Driver, until a newer APK.
export const MAP_TRIES_MAX = 2;
export const mapTryText = (code: number, tries: number): string => code + ':' + tries;
export function mapTries(saved: string | null | undefined, code: number): number {
  const m = /^(\d+):(\d+)$/.exec(saved || '');
  return m && Number(m[1]) === code ? Number(m[2]) : 0;
}
export const mapBlocked = (saved: string | null | undefined, code: number): boolean => mapTries(saved, code) >= MAP_TRIES_MAX;
