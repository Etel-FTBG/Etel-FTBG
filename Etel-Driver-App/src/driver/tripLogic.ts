// The rules of a running trip and its end (pictures ND4, ND5, ND9). No React and no phone modules, so tests can load them. The same rules as
// js/driver-ontrip.js and js/driver-w0.js of the web Driver. The server decides: the kilometres, the price, when to ask "Is the trip finished?".
// This file never counts a price. It only turns the last answer of the server into words.
import { noAnswer } from './homeLogic';
import { needsPin } from './rideLogic';

interface Trip {
  status?: string;
  trip_s?: unknown; // seconds since the start, by the clock of the server
  cash_due?: unknown; // after End trip: what "Cash received" settles
  is_group?: unknown;
  agreed_fare?: unknown;
  fare_final?: unknown;
  fare_total?: unknown;
  meter_fare?: unknown;
  traveled_km?: unknown;
  payment_method?: unknown;
  pickup_address?: string;
  dropoff_address?: string;
  still_ask?: unknown;
  fare_base?: unknown;
  fare_distance?: unknown;
  fare_wait?: unknown;
  wait_minutes?: unknown;
  fare_surge_mult?: unknown;
  fare_surge_etb?: unknown;
  fare_floor_topup?: unknown;
}
const num = (v: unknown): number => Number(v) || 0;
const known = (v: unknown): boolean => v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v));

// ---- time, km, price ----
// gotAt and now: steady() of the phone, only for the seconds since the answer. An older server: since this phone first saw the trip (firstAt, Date.now()).
export function tripMs(r: Trip, gotAt: number, now: number, firstAt: number, clock: number): number {
  if (known(r.trip_s)) return num(r.trip_s) * 1000 + Math.max(0, now - gotAt);
  return firstAt > 0 ? Math.max(0, clock - firstAt) : 0;
}
export const kmText = (r: Trip): string => num(r.traveled_km).toFixed(1);
export function priceNow(r: Trip): { label: string; value: number | null } {
  if (num(r.agreed_fare) > 0) return { label: 'Agreed price', value: num(r.agreed_fare) }; // the server bills exactly this
  const v = known(r.fare_total) ? r.fare_total : r.meter_fare;
  return { label: 'Price now', value: known(v) ? Number(v) : null };
}
export interface FareRow { label: string; note: string; etb: number }
export function fareRows(r: Trip): FareRow[] {
  if (!known(r.fare_base)) return [];
  const row = (label: string, etb: unknown, note = ''): FareRow => ({ label, note, etb: num(etb) });
  const rows = [row('Base price', r.fare_base), row('Distance', r.fare_distance, num(r.traveled_km).toFixed(2) + ' km')];
  if (num(r.fare_wait) > 0) rows.push(row('Waiting', r.fare_wait, Math.round(num(r.wait_minutes)) + ' min'));
  if (num(r.fare_surge_mult) > 1 && num(r.fare_surge_etb) > 0) rows.push(row('Busy time', r.fare_surge_etb, 'x' + num(r.fare_surge_mult).toFixed(1)));
  if (num(r.fare_floor_topup) > 0) rows.push(row('Lowest price', r.fare_floor_topup));
  rows.push(row('Total', r.fare_total));
  return rows;
}

// ---- after End trip ----
// fare_final is what the server settles. fare_total is only the price of the meter: with an agreed price or a promo code it is another number.
export function toCollect(r: Trip): number | null {
  return known(r.cash_due) ? Number(r.cash_due) : known(r.fare_final) ? Number(r.fare_final) : null;
}
export function payWay(r: Trip): 'cash' | 'app' | 'group' {
  if (r.is_group === true) return 'group';
  const m = String(r.payment_method || '').trim().toLowerCase();
  return m === '' || m === 'cash' ? 'cash' : 'app';
}

// ---- the GPS line ----
export interface GpsLine { text: string; n: number; tone: 'ok' | 'wait' | 'bad' }
const STOPPED_MS = 30000; // as on the web
const MANY = 6; // fewer points are only on their way
// point = the phone gave a point just now; quiet = ms without one; saved = points on this phone that the server does not have yet
export function gpsLine(s: { net: boolean; may: boolean | null; point: boolean; quiet: number; saved: number }): GpsLine {
  const line = (text: string, tone: GpsLine['tone'], n = 0): GpsLine => ({ text, n, tone });
  if (s.may === false) return line('Location is off. Your kilometres are not counted now.', 'bad');
  if (!s.point) return s.quiet > STOPPED_MS ? line('GPS stopped. Your kilometres are not counted now.', 'bad') : line('Looking for GPS', 'wait');
  if (s.saved > 0 && (!s.net || s.saved >= MANY)) return line(s.saved === 1 ? 'GPS is working. 1 point saved' : 'GPS is working. {n} points saved', 'ok', s.saved);
  return line('GPS works with the screen off', 'ok');
}

// ---- "Is the trip finished?" ----
export const QUIET_CLOSED_MS = 5 * 60000; // closed without an answer
export const QUIET_WAIT_MS = 15 * 60000; // "No, I am waiting": the server is quiet as long
export function askFinished(r: Trip, s: { now: number; quietUntil: number; gpsOk: boolean; net: boolean }): boolean {
  return r.still_ask === true && s.gpsOk && s.net && s.now >= s.quietUntil;
}

export const placeName = (address: unknown): string => String(address || '').split(',')[0].trim();
export function cancelText(r: Trip): string {
  if (r.status === 'in_progress') return 'The trip ends and no price is counted. If the rider must pay, press End trip.';
  return needsPin(r) ? 'Other drivers can take it. You will not see this ride again.' : 'The trip ends here.';
}

// ---- it did not work ----
const said = (e: unknown, none: string) => (e instanceof Error && e.message ? e.message : none);
export const endProblem = (e: unknown): string =>
  noAnswer(e) ? 'No answer from the server. The trip is not ended yet. Check your internet, then tap End trip again.' : said(e, 'Could not end the trip. Try again.');
export function cashProblem(e: unknown): string {
  if (noAnswer(e)) return 'No answer from the server. We do not know if the trip is closed. Check your internet, then tap again.';
  const m = said(e, '');
  if (/review limit/i.test(m)) return 'This price is high, so the office checks it first. You do not need to do anything.';
  if (/paid in the app/i.test(m)) return 'This trip is paid in the app. The payment of the rider finishes it.';
  return m || 'Could not close the trip. Try again.';
}
export const waitProblem = (e: unknown): string =>
  noAnswer(e) ? 'No answer from the server. The waiting time did not change. Check your internet.' : said(e, 'Could not change the waiting time. Try again.');
