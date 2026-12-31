// The rules of a new ride, the price offer, going to pickup and the PIN (pictures ND2, ND3 and driver-1). No React and no phone modules, so
// tests can load them. The same rules as js/driver-request.js, driver-counter.js, driver-trip.js and driver-nav-choice.js of the web Driver.
// The server decides: price, time left, who gets the ride, the highest counter-offer, the PIN.
import { HomeState, noAnswer } from './homeLogic';

interface Req {
  id?: number | string;
  left_s?: unknown;
  expires_at?: string;
  created_at?: string;
  age_s?: unknown;
  rider_offer?: unknown;
  fare_final?: unknown;
  fare_estimate?: unknown;
  offer_max?: unknown;
  my_counter?: unknown;
}
interface Trip { id?: number | string; status?: string; pickup_address?: string }
const num = (v: unknown): number => Number(v) || 0;

// ---- the countdown ----
// `left_s` is the server's own count. An older server does not send it: then its three times are used, which are all of the server's clock.
export function timeLeft(r: Req): number | null {
  if (r.left_s !== undefined && r.left_s !== null && Number.isFinite(Number(r.left_s))) return Math.max(0, Math.round(Number(r.left_s)));
  const at = (s: string | undefined) => Date.parse(String(s || '').replace(' ', 'T') + 'Z');
  const whole = (at(r.expires_at) - at(r.created_at)) / 1000;
  if (r.age_s === undefined || r.age_s === null || !Number.isFinite(whole)) return null;
  return Math.max(0, Math.round(whole - num(r.age_s)));
}
// left = the answer of the server, gotAt = when it came, now: both from the phone, only to count the seconds between them.
export function secondsNow(left: number | null, gotAt: number, now: number): number | null {
  return left === null ? null : Math.max(0, left - Math.max(0, Math.floor((now - gotAt) / 1000)));
}
export function leftText(s: number | null): string {
  return s === null ? '-' : s > 99 ? Math.ceil(s / 60) + 'm' : String(s);
}
const RING = 15;
export function ringPart(left: number | null, first: number): number {
  return left === null ? 0 : Math.max(0, Math.min(1, left / Math.max(RING, first)));
}
// The ring is two half circles (there is no svg in the app): how far each is turned. null = not shown.
export function ringTurn(part: number): { right: number | null; left: number | null } {
  const a = Math.round(part * 360);
  return { right: a > 0 ? Math.min(a, 180) : null, left: a > 180 ? a : null };
}

// ---- the price ----
export function askPrice(r: Req): number {
  return num(r.rider_offer) > 0 ? num(r.rider_offer) : num(r.fare_final) || num(r.fare_estimate);
}
// share = what Etel keeps of a fare (0 to 0.5). Only the amount is shown, never a percent.
export function keepOf(fare: number, share: number | null | undefined): number | null {
  if (typeof share !== 'number' || !(share >= 0 && share <= 0.5) || !(fare > 0)) return null;
  return Math.round(fare * (1 - share));
}
export const payWord = (m: unknown): string => (m === 'cash' ? 'Cash' : m === 'wallet' ? 'Wallet' : '');
export const tripMin = (km: unknown): number => Math.max(1, Math.round(num(km) * 3));
export const vehicleWord = (v: unknown): string => {
  const s = String(v || '').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : '';
};
export function firstName(name: unknown, none: string): string {
  return String(name || '').trim().split(/\s+/)[0] || none;
}
// "Selam Bekele (booked by Sara)" from the server: the person who rides, short, as in the picture: "Selam B."
const person = (name: unknown): string[] => String(name || '').replace(/\(.*$/, '').trim().split(/\s+/).filter(Boolean);
export function shortName(name: unknown, none: string): string {
  const p = person(name);
  return p.length > 1 ? p[0] + ' ' + p[p.length - 1].charAt(0) + '.' : p[0] || none;
}
export function initials(name: unknown): string {
  const p = person(name);
  return ((p[0] || '?').charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toUpperCase();
}

// ---- the counter-offer ----
const STEP = 5;
export const canCounter = (r: Req): boolean => num(r.rider_offer) > 0 && num(r.offer_max) > num(r.rider_offer);
const inside = (price: number, r: Req) => Math.min(Math.round(num(r.offer_max)), Math.max(Math.floor(num(r.rider_offer)) + 1, Math.round(price)));
export const counterStart = (r: Req): number => inside(num(r.my_counter) || num(r.rider_offer) + 10, r);
export const counterStep = (price: number, way: 1 | -1, r: Req): number => inside(price + way * STEP, r);
// Between two looks at the same ride: the rider raised the offer, or did not take the driver's price.
export function offerNews(was: Req | null | undefined, now: Req): 'raised' | 'refused' | null {
  if (!was) return null;
  if (num(now.rider_offer) > num(was.rider_offer) && num(was.rider_offer) > 0) return 'raised';
  return num(was.my_counter) > 0 && !(num(now.my_counter) > 0) ? 'refused' : null;
}

// ---- going to pickup ----
export function awayFrom(me: { lat: number; lng: number } | null, lat: unknown, lng: unknown): { km: number; min: number } | null {
  if (!me || !num(lat) || !num(lng)) return null;
  const r = Math.PI / 180;
  const x = (num(lat) - me.lat) * r;
  const y = (num(lng) - me.lng) * r;
  const h = Math.sin(x / 2) ** 2 + Math.cos(me.lat * r) * Math.cos(num(lat) * r) * Math.sin(y / 2) ** 2;
  const km = 2 * 6371 * Math.asin(Math.sqrt(h)) * 1.3; // no road way in the app: a straight line x1.3, as on the web
  return { km, min: Math.max(1, Math.round(km * 3)) };
}
export type MapApp = 'google' | 'waze' | 'geo';
export const MAP_APPS: { id: MapApp; name: string }[] = [
  { id: 'google', name: 'Google Maps' },
  { id: 'waze', name: 'Waze' },
  { id: 'geo', name: 'Other map app' },
];
export function mapUrl(app: MapApp, lat: number, lng: number, label: string): string {
  const ll = lat + ',' + lng;
  if (app === 'waze') return 'https://waze.com/ul?ll=' + ll + '&navigate=yes';
  if (app === 'geo') return 'geo:' + ll + '?q=' + ll + '(' + encodeURIComponent(label) + ')';
  return 'https://www.google.com/maps/dir/?api=1&destination=' + ll + '&travelmode=driving';
}
export function waitText(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
// "I have arrived" is only a page on this phone (the server has no such step). It is saved for one trip.
export const arrivedText = (ride: number, at: number): string => ride + ':' + at;
export function arrivedAt(saved: string | null | undefined, ride: number): number {
  const m = /^(\d+):(\d+)$/.exec(saved || '');
  return m && Number(m[1]) === ride ? Number(m[2]) : 0;
}
// The rider of a street hail stands next to the car: no PIN (api/lib/ride_pin.php). If the server wants one after all, the PIN page opens.
export const needsPin = (r: Trip): boolean => r.pickup_address !== 'Street hail';

// ---- the PIN ----
export function pinKey(digits: string, key: string): string {
  if (key === 'del') return digits.slice(0, -1);
  return /^\d$/.test(key) && digits.length < 4 ? digits + key : digits;
}
const said = (e: unknown, none: string) => (e instanceof Error && e.message ? e.message : none);
export interface StartProblem { text: string; clear: boolean; locked: boolean }
export function startProblem(e: unknown): StartProblem {
  const code = (e as { code?: unknown } | null)?.code;
  if (code === 'pin_wrong') return { text: 'Wrong PIN. Check it with the rider.', clear: true, locked: false };
  if (code === 'pin_locked') return { text: 'Too many wrong PINs. Ask the rider to cancel and book again, or contact support.', clear: true, locked: true };
  if (code === 'pin_required') return { text: 'This trip needs the PIN. Ask the rider for it.', clear: true, locked: false };
  if (noAnswer(e)) return { text: 'No answer from the server. The trip did not start yet. Check your internet, then tap again.', clear: false, locked: false };
  return { text: said(e, 'Could not start the trip. Try again.'), clear: false, locked: false };
}

// ---- accept did not work ----
export interface AcceptProblem { text: string; gone: boolean; pay: boolean }
export function acceptProblem(e: unknown): AcceptProblem {
  const status = (e as { status?: unknown } | null)?.status;
  if (status === 409) return { text: 'Another driver took it, or the rider cancelled.', gone: true, pay: false };
  if (status === 402) return { text: 'Cash trips are paused. Pay to take cash trips again. Wallet trips still come.', gone: false, pay: true };
  if (noAnswer(e)) return { text: 'No answer from the server. We do not know if this ride is yours. Check your internet and wait a moment.', gone: false, pay: false };
  return { text: said(e, 'Could not accept this ride. Try again.'), gone: false, pay: false };
}

// ---- which screen ----
export type RideView = 'home' | 'pickup' | 'pin' | 'trip' | 'pay';
export function rideView(state: HomeState, ride: Trip | null | undefined, arrived: number): RideView {
  if (state !== 'trip' || !ride) return 'home';
  if (ride.status !== 'accepted') return ride.status === 'arrived' ? 'pay' : 'trip';
  return arrived > 0 ? 'pin' : 'pickup';
}
// want = the ride of an alert (0 = no special one). That ride is gone: null, never another ride by surprise.
export function pickRide<T extends { id: number | string }>(list: T[], want: number): T | null {
  return (want ? list.find((r) => Number(r.id) === want) : list[0]) || null;
}
export function nextRide<T extends { id: number | string }>(list: T[], now: number): T | null {
  const i = list.findIndex((r) => Number(r.id) === now);
  const next = list[(i + 1) % Math.max(1, list.length)];
  return next && Number(next.id) !== now ? next : null;
}
export function counterProblem(e: unknown): AcceptProblem {
  if ((e as { status?: unknown } | null)?.status === 402) return acceptProblem(e);
  if (noAnswer(e)) return { text: 'No answer from the server. We do not know if your price was sent. Check your internet.', gone: false, pay: false };
  return { text: said(e, 'Could not send your price. Try again.'), gone: false, pay: false };
}
export const cancelProblem = (e: unknown): string =>
  noAnswer(e) ? 'No answer from the server. The ride may still be yours. Check your internet.' : said(e, 'Could not cancel. Try again.');
