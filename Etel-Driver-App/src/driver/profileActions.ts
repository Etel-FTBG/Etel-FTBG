import { boot } from '../api/client';
import { getDriverProfile } from '../api/driver';
import { noAnswer } from './homeLogic';
import { cleanVehicle, DocKey, Docs, Fix, Job, Vehicle } from './profileLogic';

// Every write of the Profile pages. Each is sent to the server ONCE. When the answer does not come, the server is asked what is true now.
export const readDocs = () => boot<{ documents?: Docs }>('driver_get_compliance_status', {}).then((r) => r.documents || {});
export const readFix = () => boot<{ request: Fix | null }>('driver_get_fix_request', {}).then((r) => r.request || null);
export const readJob = () => boot<Job>('driver_courier_status', {});
export const readTypes = () => boot<{ vehicle_types?: string[]; seats?: Record<string, number> }>('ride_get_vehicle_types', {});
export const readInvite = () => boot<{ referral_code?: string | null; referred_count?: number }>('driver_get_referral_info', {});
export type Sides = Record<'front' | 'side' | 'back', string>;
export const readPhotos = () => boot<{ have?: Record<keyof Sides, boolean>; complete?: boolean }>('vehicle_photos_get', {});
export interface Change { status: string; reject_reason?: string | null; requested_vehicle_type?: string; requested_vehicle_make?: string; requested_vehicle_color?: string; requested_vehicle_year?: string; requested_vehicle_plate?: string }
export const readChange = () => boot<{ request: Change | null }>('driver_get_pending_vehicle_change', {}).then((r) => r.request || null);

// The office checks the document. One of each kind can wait, so a waiting one with this date is this one.
export async function sendDocOnce(key: DocKey, date: string, photo: string): Promise<void> {
  try {
    await boot('driver_submit_compliance_document', { doc_type: key, expiry_date: date, receipt_url: photo });
  } catch (e) {
    if (!noAnswer(e)) throw e;
    const now = await readDocs().catch(() => ({}) as Docs);
    if (now[key]?.pending?.requested_expiry_date !== date) throw e;
  }
}

// review = the office checks it first, the driver goes on with the old one. saved = it is changed.
export async function changeVehicleOnce(form: Vehicle): Promise<'review' | 'saved'> {
  const v = cleanVehicle(form);
  try {
    const r = await boot<{ vehicle_change_pending?: boolean }>('driver_update_profile', { vehicle_type: v.type, vehicle_make: v.make, vehicle_color: v.color, vehicle_year: v.year, vehicle_plate: v.plate });
    return r.vehicle_change_pending ? 'review' : 'saved';
  } catch (e) {
    if (!noAnswer(e)) throw e;
    const now = await readChange().catch(() => null);
    if (now?.status === 'pending' && now.requested_vehicle_plate === v.plate && now.requested_vehicle_type === v.type) return 'review';
    throw e;
  }
}

export async function savePhotosOnce(urls: Sides): Promise<void> {
  try {
    await boot('vehicle_photos_save', { ...urls });
  } catch (e) {
    if (!noAnswer(e)) throw e;
    const d = await getDriverProfile().then((r) => r.driver, () => null);
    if (!d || (Object.keys(urls) as (keyof Sides)[]).some((s) => d['vehicle_photo_' + s] !== urls[s])) throw e;
  }
}

export async function askJobOnce(): Promise<Job> {
  try {
    return (await boot<{ status: Job }>('driver_courier_apply', {})).status;
  } catch (e) {
    if (!noAnswer(e)) throw e;
    const now = await readJob().catch(() => null);
    if (now?.state !== 'pending') throw e;
    return now;
  }
}

// The server keeps no list of these for the driver, so a lost answer stays unknown.
export async function reportOnce(ride: number, words: string): Promise<void> {
  try {
    await boot('submit_ride_issue', { category: 'other', ride_id: ride, details: words.trim() });
  } catch (e) {
    throw noAnswer(e) ? new Error('No answer from the server. We do not know if the message was sent. Check your internet.') : e;
  }
}
