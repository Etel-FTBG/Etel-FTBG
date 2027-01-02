import { boot } from '../api/client';
import { getCourierOrders } from '../api/courier';
import { noAnswer } from '../driver/homeLogic';
import type { Step } from './deliveryLogic';

export type Confirm = 'none' | 'pending' | 'confirmed' | 'rejected';
export type Problem = 'shop_closed' | 'no_answer' | 'wrong_address' | 'accident';

export async function checkConfirm(orderId: number, type: Step): Promise<Confirm> {
  const r = await boot<{ status?: Confirm }>(`check_${type}_confirmation`, { order_id: orderId });
  return r.status || 'none';
}

// A write is never sent again by itself: after a lost answer the server is asked what it has.
export async function askConfirm(orderId: number, type: Step): Promise<Confirm> {
  try {
    await boot(`request_${type}_confirmation`, { order_id: orderId });
    return 'pending';
  } catch (error) {
    if (!noAnswer(error)) throw error;
  }
  const now = await checkConfirm(orderId, type).catch(() => 'none' as Confirm);
  if (now === 'pending' || now === 'confirmed') return now;
  throw new Error('The request is not confirmed. Check your connection, then try again.');
}

export async function packageStep(orderId: number, type: Step, pin: string): Promise<void> {
  if (!/^\d{4}$/.test(pin)) throw new Error('Enter the 4-digit PIN.');
  try {
    await boot(type === 'pickup' ? 'courier_package_pickup' : 'courier_package_deliver', { order_id: orderId, pin });
    return;
  } catch (error) {
    if (!noAnswer(error)) throw error;
  }
  const wanted = type === 'pickup' ? ['picked_up', 'in_transit', 'delivered'] : ['delivered'];
  const list = await getCourierOrders().catch(() => null);
  const order = list?.orders?.find((o) => Number(o.id) === orderId);
  if (!order || !wanted.includes(String(order.status))) throw new Error('The PIN step is not confirmed. Check the order, then try again.');
}

export async function reportProblem(orderId: number, kind: Problem): Promise<void> {
  try {
    await boot('courier_report_problem', { order_id: orderId, kind });
  } catch (error) {
    if (noAnswer(error)) throw new Error('Your report may not have reached the team. Check your connection, then send it again.');
    throw error;
  }
}
