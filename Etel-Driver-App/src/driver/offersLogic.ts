// The rules of Offers, group trips and Street Hail (approved picture 10). No React and no phone modules, so tests can load them. The same rules as
// js/driver-offers.js, driver-group.js and driver-hail.js of the web Driver. The server decides which trips are here, the price, the shares and the seats.
import { noAnswer } from './homeLogic';
import { acceptProblem } from './rideLogic';

// ---- offers (driver_get_pull_requests) ----
export interface Offer {
  id: number | string;
  pickup_address?: string;
  dropoff_address?: string;
  trip_km?: number | string;
  fare?: number | string;
  from_driver_km?: number | string;
  eta_min?: number;
  waiting_s?: number;
  passenger_name?: string;
  tags?: { kind?: string; label?: string; note?: string }[];
}
export interface Pull { no_position?: boolean; offers?: Offer[]; pull?: Offer[] }
export const offerLists = (d: Pull | null | undefined): { special: Offer[]; far: Offer[] } => ({ special: d?.offers || [], far: d?.pull || [] });
export const offerCount = (d: Pull | null | undefined): number => offerLists(d).special.length + offerLists(d).far.length;
export function findOffer(d: Pull | null | undefined, id: number | string): Offer | null {
  const { special, far } = offerLists(d);
  return [...special, ...far].find((o) => String(o.id) === String(id)) || null;
}
export function offerIcon(o: Offer): 'star-outline' | 'location-outline' | 'time-outline' {
  const tag = o.tags?.[0];
  return !tag ? 'time-outline' : tag.kind === 'vip' ? 'star-outline' : 'location-outline';
}
export const badge = (n: number): string => (n > 9 ? '9+' : n > 0 ? String(n) : '');
export const km = (n: unknown): string => String(Math.round((Number(n) || 0) * 10) / 10);
export function waited(seconds: unknown): [string, 's' | 'min'] {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  return s < 90 ? [String(s), 's'] : [String(Math.round(s / 60)), 'min'];
}

// ---- group trips (driver_group_mine) ----
export interface GroupRider {
  user_id?: number;
  name?: string;
  phone?: string;
  pickup_address?: string;
  pickup_lat?: number;
  pickup_lng?: number;
  dropoff_address?: string;
  dropoff_lat?: number;
  dropoff_lng?: number;
  share?: number;
  paid?: boolean;
}
export interface Group {
  id: number;
  kind: string; // 'driver' = posted by this driver, 'rider' = made by a rider
  state: string;
  pickup_address?: string;
  dropoff_address?: string;
  total_fare?: number;
  seats_total: number;
  seats_left: number;
  riders: number;
  share_when_full?: number;
  wallet_paid?: number;
  cash_to_collect?: number;
  locked?: boolean;
  depart_at?: string | null;
  people?: GroupRider[];
}
const STATE: Record<string, string> = { open: 'Waiting for riders', finding: 'Looking for a driver', driver_coming: 'Riders are waiting for you', on_trip: 'On the trip' };
export const groupState = (s: string): string => STATE[s] || '';
export const liveGroup = (g: Group | null | undefined): Group | null => (g && STATE[g.state] ? g : null);
// edit = the seats, remove a rider, cancel: only before the start, and only the trip that this driver posted.
export function groupMay(g: Group): { edit: boolean; message: boolean } {
  const mine = g.kind === 'driver';
  const before = g.state === 'open' || g.state === 'driver_coming';
  return { edit: mine && before, message: mine && (before || g.state === 'on_trip') && !!g.people?.length };
}
export const leaves = (at: string | null | undefined): string => /^\d{4}-\d{2}-\d{2}[ T](\d{2}:\d{2})/.exec(at || '')?.[1] || '';
export const groupText = (s: string): string => s.replace(/\s+/g, ' ').trim().slice(0, 140);
export interface GroupTag { riders: number; share: number; drops?: number }

// ---- the driver code and Street Hail ----
const CODE = /^[A-Za-z0-9]{3,12}$/;
export const hailLink = (code: string): string => (CODE.test(code) ? 'https://ride.etel.et/?hail=' + code : '');
export const HAIL_KM = [2, 5, 10];
export const hailKm = (s: string): number => (/^\d{1,3}(\.\d+)?$/.test(s.trim()) && Number(s) > 0 && Number(s) <= 100 ? Number(s) : 0);
export function hailProblem(h: { who: string; km: string; open: boolean; place: unknown }): string {
  if (!h.who.trim()) return 'Type the phone number or the Etel Code of the rider.';
  if (!h.open && !hailKm(h.km)) return 'Choose the km, or Open trip to count the km by GPS.';
  return h.place ? '' : 'Your place is not known yet. Wait a moment and try again.';
}
export function hailFailed(e: unknown): { text: string; pay: boolean } {
  if (noAnswer(e)) return { text: 'No answer from the server. We do not know if the rider is linked. Check your internet and wait a moment.', pay: false };
  if ((e as { status?: number } | null)?.status === 402) return acceptProblem(e);
  return { text: e instanceof Error && e.message ? e.message : 'Could not link the rider. Try again.', pay: false };
}
