import type { Statement } from '../api/statement';
import type { Calendar } from '../calendar/dateFormat';
import { barFraction, dayName, money, shortDate, weekLabel } from '../statement/statementLogic';
import { isEtelFamilyUrl, isPaymentUrl } from '../hub/webGuard';
import { Debt } from './homeLogic';

// The rules of the Money pages (N4a), without React. Every number comes from the server; nothing here counts a price.
export type PayWay = 'etelpay' | 'telebirr' | 'cbe' | 'abyssinia';
export type TopWay = 'etelpay' | 'chapa' | 'bank' | 'cash';
export interface Payout { id: number; amount: number | string; method: string; account_number: string; account_name: string; status: string; reference?: string | null; note?: string | null; created_at: string }
export interface PayoutOptions { available: number; min: number; ways?: { key: string }[]; last: { method: string; account_number: string; account_name: string } | null; open: Payout | null; history: Payout[] }
export interface Bank { display_name: string; account_name: string; account_number: string }
export interface TopUpWay { key: TopWay; phone?: string; details?: string; banks?: Bank[] }
export interface TopUp { id: number; amount: number | string; tx_ref: string; source: string; status: string; note?: string | null; created_at: string }
export interface FuelLog { id: number; liters: number | string; cost_etb: number | string; odometer_km: number | string | null; logged_at: string }

const num = (v: unknown): number => { const n = Number(v); return isFinite(n) ? n : 0; };

// 1. The week. The server's days are days in Ethiopia (UTC+3, no summer time).
export const todayYmd = (ms: number): string => new Date(ms + 3 * 3600000).toISOString().slice(0, 10);
type Days = Pick<Statement, 'days'> | null | undefined;
export const dayOf = (st: Days, ymd: string) => st?.days.find((d) => d.date === ymd) || null;
export function weekBars(st: Days, today: string): { date: string; part: number; today: boolean }[] {
  const days = st?.days || [];
  const best = Math.max(0, ...days.map((d) => num(d.you_keep)));
  return days.map((d) => ({ date: d.date, part: barFraction(num(d.you_keep), best), today: d.date === today }));
}
export const LETTERS = { en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'], am: ['ሰ', 'ማ', 'ረ', 'ሐ', 'ዓ', 'ቅ', 'እ'] };
// What Etel keeps, in birr. Never a percent.
export function etelShare(x: { rider_paid?: unknown; promo?: unknown; you_keep?: unknown }): number {
  return Math.max(0, Math.round((num(x.rider_paid) + num(x.promo) - num(x.you_keep)) * 100) / 100);
}
// "Share statement": the same text as the web Driver, with the share of Etel in birr.
export function weekText(st: Statement, cal: Calendar, am: boolean, t: (s: string) => string): string {
  const c = st.totals;
  const line = (label: string, value: string) => t(label) + ': ' + value;
  return [
    'ETEL ' + t('Weekly statement') + ' ' + weekLabel(st.week_start, st.week_end, cal, am),
    line('You keep', money(st.total_with_tips)),
    line('Trips', String(num(c.trips))),
    line('Online hours', String(st.online_hours)),
    line('Paid by riders', money(c.rider_paid)),
    line('Promo paid by Etel', money(c.promo)),
    line('Etel share', money(etelShare(c))),
    line('Tips from riders', money(st.tips)),
    '',
    ...st.days.map((d) => `${dayName(d.date, am)} ${shortDate(d.date, cal, am)}: ${d.trips} · ${money(d.you_keep)}`),
  ].join('\n');
}

// 2. An amount as typed: "1,250.50". 0 = not an amount.
export function amountOf(text: unknown): number {
  const s = String(text ?? '').replace(/[\s,]/g, '');
  return /^\d{1,9}(\.\d{1,2})?$/.test(s) ? Number(s) : 0;
}

// 3. Cash out: the same cleaning and checks as delivery/js/driver-payout.js and the server. '' = not right.
export const PAY_WAYS: { key: PayWay; name: string; sub: string }[] = [
  { key: 'etelpay', name: 'Etel Pay wallet', sub: 'Instant, to your wallet' },
  { key: 'telebirr', name: 'Telebirr', sub: 'Paid by the office' },
  { key: 'cbe', name: 'CBE', sub: 'Commercial Bank of Ethiopia' },
  { key: 'abyssinia', name: 'Abyssinia', sub: 'Bank of Abyssinia' },
];
// Etel Pay goes at once and is not in the server's list; the list holds the ways that the office pays.
export const payWays = (ways: { key: string }[] | undefined) => PAY_WAYS.filter((w) => w.key === 'etelpay' || !ways || ways.some((x) => x.key === w.key));
export const wayName = (key: string): string => PAY_WAYS.find((w) => w.key === key)?.name || key;
export function accountOf(way: string, raw: unknown): string {
  let d = String(raw ?? '').replace(/\D/g, '');
  if (way !== 'telebirr') return d.length >= 6 && d.length <= 20 ? d : '';
  if (d.length === 12 && d.startsWith('251')) d = '0' + d.slice(3);
  if (d.length === 9 && /^[79]/.test(d)) d = '0' + d;
  return /^0[79]\d{8}$/.test(d) ? d : '';
}
export function cashOutProblem(f: { method: PayWay; amount: string; account: string; name: string; min: number; available: number }): string {
  const n = amountOf(f.amount);
  if (!n) return 'Enter an amount.';
  if (f.method !== 'etelpay' && n < f.min) return 'The smallest cash-out is ETB {n}.';
  if (n > f.available) return 'That is more than you can cash out.';
  if (f.method === 'etelpay') return '';
  if (!accountOf(f.method, f.account)) return f.method === 'telebirr' ? 'Enter the Telebirr phone number, for example 0911223344.' : 'Enter the bank account number (digits only).';
  return f.name.trim().length < 2 ? 'Enter the name on the account.' : '';
}
export const STATUS: Record<string, string> = { requested: 'Waiting for the office', pending: 'Waiting for the office', paid: 'Paid', approved: 'Added', rejected: 'Not accepted', cancelled: 'Cancelled' };

// 4. Top up. short = the word on the small choice "Pay with".
export const TOP_WAYS: { key: TopWay; name: string; short: string; sub: string; icon: string }[] = [
  { key: 'etelpay', name: 'Etel Pay', short: 'Etel Pay', sub: 'Send from your Etel Pay wallet', icon: 'wallet-outline' },
  { key: 'chapa', name: 'Card or mobile money', short: 'Mobile money', sub: 'Pay now with Chapa', icon: 'card-outline' },
  { key: 'bank', name: 'Bank transfer', short: 'Bank', sub: 'Send to our account and add the receipt', icon: 'business-outline' },
  { key: 'cash', name: 'Cash at an Etel office or agent', short: 'Cash', sub: 'Pay cash and the office adds it', icon: 'cash-outline' },
];
export const topWay = (key: string) => TOP_WAYS.find((w) => w.key === key) || TOP_WAYS[0];
export const openWays = (ways: TopUpWay[] | null | undefined): TopUpWay[] => (ways || []).filter((w) => TOP_WAYS.some((x) => x.key === w.key));
export function topUpProblem(f: { way: TopWay; amount: string; reference: string; photo: string }): string {
  const n = amountOf(f.amount);
  if (!n) return 'Type the amount first.';
  if (f.way === 'chapa' && (n < 10 || n > 50000)) return 'Type an amount from ETB 10 to ETB 50,000.';
  if (f.way === 'etelpay' && !f.reference.trim()) return 'Type the Etel Pay reference.';
  return f.way === 'bank' && !f.photo ? 'Add the receipt photo.' : '';
}
export const payAmount = (d: Pick<Debt, 'owed'> | null | undefined): number => Math.max(0, Math.ceil(num(d?.owed)));

// 5. The page of Chapa. ETEL's server asks Chapa itself (chapa-return.php) and then sends the page to the web Driver: there the app closes it.
export const chapaPage = (url: unknown): boolean => typeof url === 'string' && isPaymentUrl(url);
export function chapaBack(url: string): '' | 'paid' | 'unsure' {
  if (!isEtelFamilyUrl(url) || /\/api\/chapa-return\.php/.test(url)) return '';
  return /[?&]chapa=(completed|already)(&|$)/.test(url) ? 'paid' : 'unsure';
}

// 6. Fuel.
export function fuelProblem(f: { liters: string; cost: string; km: string }): string {
  if (!amountOf(f.liters)) return 'Write how many liters you bought.';
  if (!amountOf(f.cost)) return 'Write how much you paid.';
  return f.km.trim() && !amountOf(f.km) ? 'Write the km with digits only.' : '';
}
