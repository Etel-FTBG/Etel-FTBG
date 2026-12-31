import { Calendar, toServerDate } from '../calendar/dateFormat';

// The rules of the Profile pages (approved picture 11). No React and no phone modules here, so tests can load them.
// The server and the office decide: a document, a vehicle, the extra job. This file turns their answers into words.

// Today in Hawassa: the server compares the end dates with its own day.
export const today = (now: number = Date.now()): string => new Date(now + 3 * 3600000).toISOString().slice(0, 10);

export type DocKey = 'insurance' | 'technical_inspection' | 'road_fund' | 'driving_licence';
export interface Doc { status?: string; expiry_date?: string | null; pending?: { requested_expiry_date?: string } | null }
export type Docs = Partial<Record<DocKey, Doc>>;
export type DocState = 'ok' | 'soon' | 'expired' | 'review' | 'missing';
export const DOCS: { key: DocKey; name: string; icon: string; photo: string }[] = [
  { key: 'insurance', name: 'Insurance', icon: 'shield-outline', photo: 'driver_insurance_photo' },
  { key: 'technical_inspection', name: 'Technical inspection', icon: 'build-outline', photo: 'driver_technical_inspection_photo' },
  { key: 'road_fund', name: 'Road fund', icon: 'receipt-outline', photo: 'driver_road_fund_photo' },
  { key: 'driving_licence', name: 'Driving licence', icon: 'card-outline', photo: 'driver_driving_licence_photo' },
];
export const DOC_WORD: Record<DocState, string> = { ok: 'OK', soon: 'Soon', expired: 'Expired', review: 'In review', missing: 'Missing' };

const DAY = 86400000;
export function daysLeft(date: string, now: string): number {
  return Math.round((Date.parse(date.slice(0, 10)) - Date.parse(now)) / DAY);
}
// Soon = 30 days or less, as on the web.
export function docState(d: Doc | null | undefined, now: string): { state: DocState; date: string } {
  if (d?.pending) return { state: 'review', date: d.pending.requested_expiry_date || '' };
  if (!d?.expiry_date) return { state: 'missing', date: '' };
  if (d.status === 'expired') return { state: 'expired', date: d.expiry_date };
  if (d.status !== 'valid') return { state: 'missing', date: '' };
  return { state: daysLeft(d.expiry_date, now) <= 30 ? 'soon' : 'ok', date: d.expiry_date };
}
export function docsToFix(docs: Docs | null | undefined, now: string): DocKey[] {
  if (!docs) return [];
  return DOCS.map((d) => d.key).filter((k) => ['soon', 'expired', 'missing'].includes(docState(docs[k], now).state));
}

// The end date as it stands on the document, in its own calendar. null = not a date.
export const typedDate = (d: string, m: string, y: string, cal: Calendar): string | null => toServerDate([y, m, d].map((x) => x.trim()).join('-'), cal);
export function docProblem(date: string | null, photo: string, now: string): string {
  if (!date) return 'Type the end date that is on the document.';
  if (date < now) return 'The end date must be today or later.';
  if (daysLeft(date, now) > 366 * 15) return 'Check the year. Is it the right calendar?';
  return photo ? '' : 'Add a photo of the document.';
}

// The vehicle. The server knows more types than this app: a new one shows its own name.
export interface Vehicle { type: string; make: string; color: string; year: string; plate: string }
type Row = Record<string, unknown> | null | undefined;
const NAMES: Record<string, string> = { bajaj: 'Bajaj', qute: 'Qute', car: 'Car', moto: 'Moto', ev_car: 'EV Car', minibus: 'Minibus' };
const word = (v: unknown): string => String(v ?? '').trim();
const slug = (v: unknown): string => { const s = word(v).toLowerCase().replace(/ /g, '_'); return s === 'motorcycle' || s === 'motorbike' ? 'moto' : s; };
export const vehicleName = (type: unknown): string => {
  const s = slug(type);
  return NAMES[s] || (s ? s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ') : '');
};
export const vehiclePic = (type: unknown): string => (NAMES[slug(type)] ? slug(type) : '');
export function vehicleForm(d: Row): Vehicle {
  return { type: word(d?.vehicle_type).toLowerCase(), make: word(d?.vehicle_make), color: word(d?.vehicle_color), year: Number(d?.vehicle_year) ? word(d?.vehicle_year) : '', plate: word(d?.vehicle_plate) };
}
export const cleanVehicle = (v: Vehicle): Vehicle => ({ type: v.type, make: v.make.trim(), color: v.color.trim(), year: v.year.trim(), plate: v.plate.trim().toUpperCase() });
export function vehicleProblem(v: Vehicle, was: Vehicle, now: string): string {
  const next = cleanVehicle(v);
  if (!next.plate) return 'Write the plate number.';
  if (next.year && !(/^\d{4}$/.test(next.year) && Number(next.year) > 1950 && Number(next.year) <= Number(now.slice(0, 4)) + 1)) return 'Write the year with 4 numbers.';
  return JSON.stringify(next) === JSON.stringify(cleanVehicle(was)) ? 'You did not change anything.' : '';
}
// The types that the owner opened, and always the driver's own.
export function vehicleTypes(r: { vehicle_types?: string[] } | null | undefined, own: string): string[] {
  const list = (r?.vehicle_types || []).map((x) => String(x).toLowerCase());
  return !own || list.includes(own) ? list : [...list, own];
}

export function initials(name: unknown): string {
  return word(name).split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x.charAt(0).toUpperCase()).join('') || '?';
}
export function numbers(d: Row): [string, string, string] {
  const r = Number(d?.rating) || 0;
  return [r > 0 ? r.toFixed(1) : '-', String(Number(d?.total_rides) || 0), '+' + (Number(d?.priority_score) || 100)];
}

// "Please fix": the office asks the driver for something. Vehicle photos are sent in the app, the sign-up papers in the web form.
export interface Fix { id: number; items?: string[]; note?: string; status: string }
const FIX: Record<string, string> = {
  selfie: 'selfie', licence_photo: 'licence photo', licence_details: 'licence name, number or date of birth', plate: 'plate number',
  vehicle: 'vehicle type and details', vehicle_photos: 'vehicle photos', other: 'something else (see the note)',
};
export function fixView(f: Fix | null | undefined): { words: string[]; note: string; go: '' | 'photos' | 'web' } | null {
  if (!f) return null;
  const items = (f.items || []).filter((k) => FIX[k]);
  return { words: items.map((k) => FIX[k]), note: f.note || '', go: f.status !== 'open' ? '' : items.join() === 'vehicle_photos' ? 'photos' : 'web' };
}

// The extra job: deliveries. The office says yes or no.
export interface Job { state: string; role?: string; is_ride_driver?: boolean; can_apply?: boolean; note?: string }
const JOB: Record<string, [string, string]> = {
  none: ['Earn more with the same vehicle', 'Deliver orders and packages too, with the same account and the same vehicle. The office approves you first.'],
  pending: ['Waiting for the office', 'You will see the answer here. Until then you get no delivery jobs.'],
  approved: ['Approved', 'You also do deliveries. Sign out and sign in once, then open Courier.'],
  rejected: ['Not approved', 'The office did not approve this time. You can ask again.'],
  suspended: ['Paused', 'Your delivery job is paused by the office.'],
};
// myRole = the account as this app knows it: it learns a new role at the next sign-in.
export function jobView(j: Job | null | undefined, myRole: string | undefined): { short: string; text: string; note: string; ask: boolean; open: boolean } | null {
  if (!j || !j.is_ride_driver || !JOB[j.state]) return null;
  const open = j.state === 'approved' && (myRole === 'courier' || myRole === 'admin');
  const text = open ? 'You also do deliveries, with this account.' : j.state === 'none' && !j.can_apply ? 'Finish your driver registration first, then you can ask for this job.' : JOB[j.state][1];
  return { short: JOB[j.state][0], text, note: j.state === 'rejected' ? j.note || '' : '', ask: !!j.can_apply && (j.state === 'none' || j.state === 'rejected'), open };
}

export const INVITE_LINK = 'https://ethelmarket.com/delivery/login?role=driver&mode=register';
