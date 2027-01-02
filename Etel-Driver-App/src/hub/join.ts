// "Become a ..." cards on the home screen. Each one opens that job's registration form inside the app, on the same sign-in.
// The server decides who is approved; these cards only open the forms.
import { HUB_APPS, HubApp, SITE_ORIGIN, hubVisible } from './apps';
import { EtelRole } from './session';

// base = the app of that job: its logo, and when the owner hides that app its card is hidden too.
const JOINS = [
  { key: 'join_driver', base: 'driver', title: 'Become a Driver', subtitle: 'Drive and earn', path: '/apply.html?job=driver&source=app' },
  { key: 'join_courier', base: 'courier', title: 'Become a Courier', subtitle: 'Deliver orders', path: '/apply.html?job=courier&source=app' },
  { key: 'join_service', base: 'service', title: 'Become a Service giver', subtitle: 'Register your shop', path: '/apply.html?job=business&source=app' },
  { key: 'join_agent', base: 'agent', title: 'Become an Agent', subtitle: 'Earn by referring', path: '/agent/?source=app' },
];

// A customer may join any of them. Someone who already works for ETEL sees only Agent. Admins see none.
export function joinCards(role: EtelRole | undefined, mem: { agent?: boolean }): HubApp[] {
  if (!role || role === 'admin') return [];
  const out: HubApp[] = [];
  for (const j of JOINS) {
    const base = HUB_APPS.find((a) => a.key === j.base);
    if (!base || !hubVisible(base, role)) continue;
    if (j.base === 'agent' ? !!mem.agent : role !== 'customer') continue;
    out.push({ ...base, key: j.key, title: j.title, subtitle: j.subtitle, membership: undefined, status: 'live', url: SITE_ORIGIN + j.path });
  }
  return out;
}
