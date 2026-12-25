// What the home page shows (approved pictures A4 and A5). Who may see which app is the same rule as before.
import { HUB_APPS, HubApp, hubVisible } from './apps';
import { sortApps } from './hubContent';
import { canGoOnline, canOpen, EtelRole } from './session';

// Built-in order: the things a person does first, Etel-ID last. The owner's order numbers (Admin) still come first.
const ORDER = ['ride', 'customer', 'driver', 'courier', 'service', 'investor', 'equb', 'agent', 'pay', 'madeya', 'gebeya', 'id', 'admin'];

export function homeApps(role: EtelRole | undefined, mem: { investor?: boolean; equb?: boolean; agent?: boolean }): HubApp[] {
  const rank = (a: HubApp) => (ORDER.indexOf(a.key) + 1 || ORDER.length + 1);
  const list = HUB_APPS.filter((a) => a.status === 'live' && hubVisible(a, role) && (a.membership ? !!mem[a.membership] : a.key === 'id' || canOpen(a.key, role)));
  return sortApps(list.sort((x, y) => rank(x) - rank(y)));
}

export interface LiveLine {
  app: 'ride' | 'customer';
  text: string;
}

// The green line shows only when the server says a trip or an order is running.
export function liveLines(c: { trips: number; deliveries: number }): LiveLine[] {
  const out: LiveLine[] = [];
  if (c.trips > 0) out.push({ app: 'ride', text: `${c.trips} ${c.trips === 1 ? 'trip' : 'trips'} in progress` });
  if (c.deliveries > 0) out.push({ app: 'customer', text: `${c.deliveries} ${c.deliveries === 1 ? 'order' : 'orders'} in progress` });
  return out;
}

// The online card: people who work, and admin (to test the golden light). A customer does not see it, unless still online
// from before: then it stays so they can go offline.
export function showOnlineCard(role: EtelRole | undefined, online: boolean): boolean {
  return canGoOnline(role) || role === 'admin' || online;
}

// The three numbers on the card of people who work, all from the server (hub_counts). New orders (courier, service) are requests too.
export function workCounts(c: { trips: number; requests: number; orders: number; deliveries: number }): { label: string; value: number }[] {
  return [
    { label: 'Requests', value: c.requests + c.orders },
    { label: 'Trips', value: c.trips },
    { label: 'Deliveries', value: c.deliveries },
  ];
}
