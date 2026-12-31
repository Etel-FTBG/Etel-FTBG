import { useEffect, useState } from 'react';
import { HUB_APPS } from './apps';
import { EtelRole } from './session';
import { isEtelFamilyUrl, onlyOnEtel } from './webGuard';

// The web apps live in one place (WebHost, mounted once above the navigator) instead of inside the screen, so an app that was
// preloaded or opened before is still alive when you open it again, and opens at once.
export interface PageState {
  loading: boolean;
  failed: boolean;
  canGoBack: boolean;
}
interface Host {
  opened: string[]; // oldest first; at most MAX are kept alive
  active: string | null; // the app the WebApp screen is showing right now
  top: number; // where the page starts, below the screen's bar
  pages: Record<string, PageState>;
  urls: Record<string, string>; // a page to open instead of the app's own first page (Forgot password, Privacy ...)
}

const MAX = 3;
const fresh = (): PageState => ({ loading: true, failed: false, canGoBack: false });
let host: Host = { opened: [], active: null, top: 0, pages: {}, urls: {} };
const listeners = new Set<(h: Host) => void>();
let used: string[] = []; // the apps in the order they were last shown, newest last
type Handle = { goBack(): void; reload(): void; injectJavaScript(js: string): void };
const handles: Record<string, Handle | null> = {};

function set(next: Host) {
  host = next;
  listeners.forEach((l) => l(host));
}

export const hostSnapshot = (): Host => host;

export function useWebHost(): Host {
  const [h, setH] = useState(host);
  useEffect(() => {
    listeners.add(setH);
    setH(host);
    return () => {
      listeners.delete(setH);
    };
  }, []);
  return h;
}

export function registerHandle(key: string, h: Handle | null) {
  handles[key] = h;
}
export function hostGoBack(key: string) {
  handles[key]?.goBack();
}
// Runs a line of script in an open page, only when that page is on ETEL's own site.
export function hostRun(key: string, js: string) {
  handles[key]?.injectJavaScript(onlyOnEtel(js));
}
export function hostReload(key: string) {
  patchPage(key, { loading: true, failed: false });
  handles[key]?.reload();
}

// After the "Page size" choice changes, the pages already open are drawn again so they take it.
export function reloadOpenPages() {
  host.opened.forEach((k) => hostReload(k));
}

export function patchPage(key: string, p: Partial<PageState>) {
  const cur = host.pages[key] || fresh();
  set({ ...host, pages: { ...host.pages, [key]: { ...cur, ...p } } });
}

// Makes sure an app is mounted (hidden) so it starts loading; the oldest idle one is dropped past MAX.
export function warmApp(key: string) {
  if (host.opened.includes(key)) return;
  let opened = [...host.opened, key];
  while (opened.length > MAX) {
    // The one shown longest ago goes (a page never shown counts as oldest). `opened` keeps its order: moving a view could reload it.
    const idle = opened.filter((k) => k !== host.active && k !== key);
    const drop = idle.sort((a, b) => used.indexOf(a) - used.indexOf(b))[0];
    if (!drop) break;
    opened = opened.filter((k) => k !== drop);
  }
  set({ ...host, opened, pages: { ...host.pages, [key]: fresh() } });
}

// `url` = one ETEL page to show in this app's place; without it the app opens on its own first page.
export function activateApp(key: string, top: number, url?: string) {
  const start = url && isEtelFamilyUrl(url) ? url : '';
  if ((host.urls[key] || '') !== start) {
    // A different first page: the view is made again (its key has the address in it), so its state starts fresh.
    set({ ...host, urls: { ...host.urls, [key]: start }, pages: { ...host.pages, [key]: fresh() } });
  }
  used = [...used.filter((k) => k !== key), key];
  warmApp(key);
  set({ ...host, active: key, top });
}
export function deactivateApp(key: string) {
  if (host.active === key) set({ ...host, active: null });
}

// Closes one page for good (it stops running). Used when the native Driver is open: the web Driver page must not run beside it.
export function closeApp(key: string) {
  if (!host.opened.includes(key) || host.active === key) return;
  used = used.filter((k) => k !== key);
  set({ ...host, opened: host.opened.filter((k) => k !== key) });
}

// Sign-out or a different account: nothing may stay alive with the old login.
export function resetHost() {
  used = [];
  set({ opened: [], active: host.active, top: host.top, pages: {}, urls: {} });
}

// The app each role lands in most often; it is loaded in the background right after sign-in.
export function primaryAppFor(role: EtelRole | undefined): string | null {
  if (role === 'driver') return 'driver';
  if (role === 'courier') return 'courier';
  if (role === 'service_giver') return 'service';
  if (role === 'customer') return 'ride';
  return null;
}
export const knownApp = (key: string) => HUB_APPS.some((a) => a.key === key && a.status === 'live');
