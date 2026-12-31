import { boot } from '../api/client';
import { getDriverProfile } from '../api/driver';
import { asRide } from '../api/ride';
import { ActiveRide } from '../types/ride';
import { arrived, Msg } from './chatLogic';
import { noAnswer } from './homeLogic';
import { Group, groupText } from './offersLogic';

// Every write of the group trips, Street Hail, the chat and the news. Each is sent to the server ONCE. When the answer does not come, the server is asked what is true now.
export const myGroup = () => boot<{ group: Group | null }>('driver_group_mine', {}).then((r) => r.group || null);
const ask = () => myGroup().then((group) => ({ known: true, group }), () => ({ known: false, group: null as Group | null }));

export async function lockOnce(g: Group, locked: boolean): Promise<Group> {
  try {
    return (await boot<{ group: Group }>('driver_group_lock', { group_id: g.id, locked: locked ? 1 : 0 })).group;
  } catch (e) {
    if (!noAnswer(e)) throw e;
    const now = (await ask()).group;
    if (now && Number(now.id) === Number(g.id) && !!now.locked === locked) return now;
    throw e;
  }
}
export async function removeOnce(g: Group, rider: number): Promise<Group> {
  try {
    return (await boot<{ group: Group }>('driver_group_remove_rider', { group_id: g.id, user_id: rider })).group;
  } catch (e) {
    if (!noAnswer(e)) throw e;
    const now = (await ask()).group;
    if (now && Number(now.id) === Number(g.id) && !now.people?.some((x) => Number(x.user_id) === rider)) return now;
    throw e;
  }
}
export async function cancelGroupOnce(g: Group): Promise<void> {
  try {
    await boot('driver_group_cancel', { group_id: g.id });
  } catch (e) {
    if (!noAnswer(e)) throw e;
    const now = await ask();
    if (!now.known || Number(now.group?.id) === Number(g.id)) throw e;
  }
}
// The server keeps no list of these messages, so a lost answer stays unknown.
export async function tellGroupOnce(g: Group, text: string): Promise<void> {
  try {
    await boot('driver_group_message', { group_id: g.id, text: groupText(text) });
  } catch (e) {
    throw noAnswer(e) ? new Error('No answer from the server. We do not know if the message was sent. Check your internet.') : e;
  }
}

// Street Hail: the trip is made at once, in the name of the rider.
export interface Hail { phone: string; km: number; open: boolean; lat: number; lng: number }
export async function hailOnce(h: Hail): Promise<ActiveRide> {
  let problem: unknown = null;
  try {
    const mine = asRide(await boot<unknown>('driver_hail_customer', { phone: h.phone.trim(), km: h.open ? 0 : h.km, lat: h.lat, lng: h.lng, ...(h.open ? { open: 1 } : {}) }));
    if (mine) return mine;
  } catch (e) {
    if (!noAnswer(e)) throw e;
    problem = e;
  }
  const ride = await getDriverProfile().then((r) => asRide(r.active_ride), () => null);
  if (ride) return ride;
  throw problem || new Error('Could not link the rider. Try again.');
}

// The chat. after = the last message before this one. again = the driver tapped "try again": first look if the message is there.
export const readChat = (ride: number, after: number) => boot<{ messages?: Msg[]; other_typing?: boolean }>('get_ride_messages', { ride_id: ride, ...(after ? { since_id: after } : {}) });
const isThere = (ride: number, body: string, after: number) => readChat(ride, after).then((r) => arrived(r.messages || [], body, after));
export async function sendOnce(ride: number, body: string, after: number, again = false): Promise<void> {
  if (again && (await isThere(ride, body, after))) return; // no answer here = nothing is sent
  try {
    await boot('send_ride_message', { ride_id: ride, body });
  } catch (e) {
    if (!noAnswer(e) || !(await isThere(ride, body, after).catch(() => false))) throw e;
  }
}

// "Read" is only a mark: a lost one stops nothing.
export const readNews = (id: number): Promise<unknown> => boot('driver_mark_announcement_read', { announcement_id: id }).catch(() => {});
