import * as Location from 'expo-location';
import { boot, getToken } from '../api/client';
import { getCourierOrders, getCourierProfile } from '../api/courier';
import { followCompany, COMPANIES } from '../hub/companies';
import { noAnswer } from '../driver/homeLogic';
import { hasActiveCourierOrder } from './courierLogic';
import type { CourierJob } from './courierLogic';

export interface CourierPoint {
  lat: number;
  lng: number;
  heading: number | null;
  at: number;
}

function isOnline(status: string): boolean {
  return status === 'online' || status === 'busy';
}

async function verifiedProfileWrite(write: () => Promise<unknown>, wanted: (status: string) => boolean, message: string): Promise<void> {
  try {
    await write();
  } catch (error) {
    if (!noAnswer(error)) throw error;
    let profile;
    try {
      profile = await getCourierProfile();
    } catch {
      throw new Error(message);
    }
    if (!wanted(profile.status)) throw new Error(message);
  }
}

export async function goCourierOnlineOnce(): Promise<CourierPoint> {
  if (!(await getToken())) throw new Error('Sign in with your EtelID first.');
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') throw new Error('Location permission is needed to go online.');
  const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  const point: CourierPoint = {
    lat: location.coords.latitude,
    lng: location.coords.longitude,
    heading: location.coords.heading,
    at: Math.round(location.timestamp) || Date.now(),
  };
  await verifiedProfileWrite(
    () => COMPANIES.delivery.goOnline(point.lat, point.lng),
    isOnline,
    'Could not confirm your online status. Check your Courier page before trying again.',
  );
  await followCompany('delivery', true, true);
  return point;
}

export async function goCourierOfflineOnce(): Promise<void> {
  await verifiedProfileWrite(
    () => COMPANIES.delivery.goOffline(),
    (status) => status === 'offline',
    'Could not confirm that you are offline. Check your Courier page before trying again.',
  );
  await followCompany('delivery', false);
}

export async function acceptCourierJobOnce(orderId: number): Promise<void> {
  if (!Number.isInteger(orderId) || orderId <= 0) throw new Error('This job has an invalid number.');
  try {
    await boot('courier_accept_order', { order_id: orderId });
    return;
  } catch (error) {
    if (!noAnswer(error)) throw error;
  }

  let orders: CourierJob[];
  try {
    const result = await getCourierOrders();
    if (!Array.isArray(result.orders)) throw new Error('The server returned an incomplete order list.');
    orders = result.orders;
  } catch {
    throw new Error('Could not confirm this job. Open web Courier and check Active before trying again.');
  }

  const accepted = orders.some((order) => Number(order.id) === orderId && hasActiveCourierOrder([order]));
  if (!accepted) throw new Error('The server has not confirmed this job. Refresh your jobs before trying again.');
}
