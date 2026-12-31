import { boot } from '../api/client';
import { noAnswer } from './homeLogic';
import type { FuelLog, PayoutOptions, PayWay, TopUp, TopWay } from './moneyLogic';

// Every write of the Money pages. Each is sent to the server ONCE. When the answer does not come, the server is asked what is true now.
const cents = (v: unknown): number => Math.round((Number(v) || 0) * 100);
const options = () => boot<PayoutOptions>('driver_payout_options', {}).catch(() => null);

// Cash out to the Etel Pay wallet. held = the money left the balance, the wallet has not said yes yet. unknown = nobody can say.
export async function cashOutOnce(amount: number, before: number): Promise<'sent' | 'held' | 'unknown'> {
  try {
    await boot('driver_cashout', { amount });
    return 'sent';
  } catch (e) {
    if (!noAnswer(e)) throw e;
    const now = await options();
    if (!now) return 'unknown';
    if (cents(now.available) === cents(before)) throw e;
    return cents(now.available) === cents(before) - cents(amount) ? 'held' : 'unknown';
  }
}

// Telebirr and banks: the office pays by hand. Only one request can be open, so an open one of the same amount is this one.
export async function requestOnce(r: { method: PayWay; amount: number; account: string; name: string }): Promise<void> {
  try {
    await boot('driver_payout_request', { amount: r.amount, method: r.method, account_number: r.account, account_name: r.name });
  } catch (e) {
    if (!noAnswer(e)) throw e;
    const open = (await options())?.open;
    if (!open || open.method !== r.method || cents(open.amount) !== cents(r.amount)) throw e;
  }
}

export async function cancelRequestOnce(id: number): Promise<void> {
  try {
    await boot('driver_payout_cancel', { id });
  } catch (e) {
    if (!noAnswer(e)) throw e;
    const now = await options();
    if (now?.history.find((h) => Number(h.id) === id)?.status !== 'cancelled') throw e;
  }
}

export interface TopUpAsk { way: Exclude<TopWay, 'chapa'>; amount: number; reference?: string; note?: string; photo?: string }
const SOURCE = { etelpay: 'etelpay', bank: 'manual_receipt', cash: 'cash_agent' };
// lastId = the newest request before this one (null = not known): only a newer one can be this one.
export async function topUpOnce(r: TopUpAsk, lastId: number | null): Promise<void> {
  const photo = r.photo ? { receipt_image_url: r.photo } : {};
  const note = r.note?.trim() ? { note: r.note.trim() } : {};
  try {
    if (r.way === 'etelpay') await boot('driver_topup_etel_money', { amount: r.amount, tx_ref: (r.reference || '').trim(), ...photo });
    else if (r.way === 'bank') await boot('driver_submit_manual_topup', { amount: r.amount, ...note, ...photo });
    else await boot('driver_topup_cash_request', { amount: r.amount, ...note });
  } catch (e) {
    if (!noAnswer(e) || lastId === null) throw e;
    const { topups } = await topUps().catch(() => ({ topups: [] as TopUp[] }));
    if (!topups.some((x) => Number(x.id) > lastId && x.source === SOURCE[r.way] && cents(x.amount) === cents(r.amount))) throw e;
  }
}
export const topUps = () => boot<{ topups: TopUp[] }>('driver_get_topup_history', {});

// Chapa: the server makes the payment page. Nothing is paid by this call.
export const chapaStart = (amount: number) => boot<{ checkout_url: string; tx_ref: string }>('driver_topup_chapa_init', { amount });
// After the page is closed: has the server the money?
export async function chapaPaid(ref: string): Promise<boolean> {
  const { topups } = await topUps().catch(() => ({ topups: [] as TopUp[] }));
  return topups.some((x) => x.tx_ref === ref && x.status === 'approved');
}

const fuelLogs = () => boot<{ logs: FuelLog[] }>('driver_list_fuel_logs', {}).then((d) => d.logs || [], () => null);
export async function addFuelOnce(f: { liters: number; cost: number; km: number | null }, lastId: number | null): Promise<void> {
  try {
    await boot('driver_add_fuel_log', { liters: f.liters, cost_etb: f.cost, ...(f.km ? { odometer_km: f.km } : {}) });
  } catch (e) {
    if (!noAnswer(e) || lastId === null) throw e;
    const logs = await fuelLogs();
    if (!logs?.some((l) => Number(l.id) > lastId && cents(l.cost_etb) === cents(f.cost) && cents(l.liters) === cents(f.liters))) throw e;
  }
}
export async function removeFuelOnce(id: number): Promise<void> {
  try {
    await boot('driver_delete_fuel_log', { id });
  } catch (e) {
    if (!noAnswer(e)) throw e;
    const logs = await fuelLogs();
    if (!logs || logs.some((l) => Number(l.id) === id)) throw e;
  }
}
