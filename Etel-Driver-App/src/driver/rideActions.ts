import { boot } from '../api/client';
import { getDriverProfile } from '../api/driver';
import { asRide, getNearbyRequests } from '../api/ride';
import { ActiveRide } from '../types/ride';
import { noAnswer } from './homeLogic';

// Accept, start, cancel and the counter-offer. Each is sent to the server ONCE. When the answer does not come, the server is asked what is true now.
type Asked = { known: boolean; ride: ActiveRide | null };
async function askTrip(): Promise<Asked> {
  try {
    return { known: true, ride: asRide((await getDriverProfile()).active_ride) };
  } catch {
    return { known: false, ride: null };
  }
}
const is = (r: ActiveRide | null | undefined, id: number): r is ActiveRide => !!r && Number(r.id) === id;

export async function acceptOnce(id: number): Promise<ActiveRide> {
  let problem: unknown = null;
  try {
    const mine = asRide(await boot<unknown>('driver_accept_ride', { request_id: id }));
    if (is(mine, id)) return mine;
  } catch (e) {
    // 400 can be "Finish your current ride first" after a lost answer: then this ride may already be the current one.
    if (!noAnswer(e) && (e as { status?: number }).status !== 400) throw e;
    problem = e;
  }
  const { ride } = await askTrip();
  if (is(ride, id)) return ride;
  throw problem || new Error('Could not accept this ride. Try again.');
}

// pin empty = a trip that needs none; the server decides.
export async function startOnce(id: number, pin?: string): Promise<void> {
  try {
    await boot('driver_start_ride', { ride_id: id, ...(pin ? { pin } : {}) });
  } catch (e) {
    if (!noAnswer(e)) throw e;
    const { ride } = await askTrip();
    if (!is(ride, id) || ride.status !== 'in_progress') throw e;
  }
}

export async function cancelOnce(id: number): Promise<void> {
  try {
    await boot('driver_cancel_ride', { ride_id: id });
  } catch (e) {
    if (!noAnswer(e)) throw e;
    const now = await askTrip();
    if (!now.known || is(now.ride, id)) throw e;
  }
}

export async function counterOnce(id: number, price: number): Promise<void> {
  try {
    await boot('driver_counter_offer', { request_id: id, price });
  } catch (e) {
    if (!noAnswer(e)) throw e;
    const list = await getNearbyRequests().then((r) => r.requests, () => []);
    if (!list.some((r) => Number(r.id) === id && Number(r.my_counter) === price)) throw e;
  }
}

// End trip. The amount comes with the answer. null = the trip is closed already (for example by the office).
export async function endOnce(trip: ActiveRide): Promise<ActiveRide | null> {
  const id = Number(trip.id);
  try {
    const a = await boot<{ fare?: number; distance_km?: number }>('driver_arrived', { ride_id: id });
    return { ...trip, ...a, id: trip.id, status: 'arrived', still_ask: false, fare_final: Number(a.fare) || undefined };
  } catch (e) {
    if (!noAnswer(e) && (e as { status?: number }).status === 403) throw e;
    const now = await askTrip(); // also "Active ride not found": an earlier tap may have ended it
    if (is(now.ride, id) && now.ride.status === 'arrived') return now.ride;
    if (now.known && !is(now.ride, id)) return null;
    throw e;
  }
}

// The server closes a second "Cash received" of the same trip without a second payment, but it is still sent only by a tap.
export async function cashOnce(id: number): Promise<void> {
  try {
    await boot('driver_cash_received', { ride_id: id });
  } catch (e) {
    if (!noAnswer(e)) throw e;
    const now = await askTrip();
    if (!now.known || is(now.ride, id)) throw e;
  }
}

// The server only knows "switch", so ask how it is first: the clock may have stopped by itself when the car moved. Gives how it is now.
export async function waitOnce(id: number, want: boolean): Promise<boolean> {
  const was = await askTrip();
  if (!was.known || !is(was.ride, id)) throw Object.assign(new Error(), { status: 0 }); // nothing known: nothing sent
  if (!!was.ride.wait_active === want) return want;
  try {
    return !!(await boot<{ wait_active?: boolean }>('driver_toggle_wait', { ride_id: id })).wait_active;
  } catch (e) {
    if (!noAnswer(e)) throw e;
    const { ride } = await askTrip();
    if (is(ride, id) && !!ride.wait_active === want) return want;
    throw e;
  }
}

export async function stillOnce(id: number): Promise<void> {
  await boot('driver_trip_still_waiting', { ride_id: id });
}
// Stars are a wish, not a duty: a lost message stops nothing.
export async function rateOnce(id: number, stars: number): Promise<boolean> {
  return boot('rate_rider', { ride_id: id, rating: stars }).then(() => true, () => false);
}

// The ride leaves this phone at once. If the message does not arrive, other drivers still get the ride: nothing is lost.
export async function declineOnce(id: number): Promise<void> {
  await boot('driver_decline_ride', { request_id: id }).catch(() => {});
}
