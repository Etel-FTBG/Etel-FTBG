import { useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { boot, setToken, clearToken } from '../api/client';
import { clearSavedPoints, stopDriverLocationTracking } from '../location/backgroundLocationTask';
import { unregisterPushNotifications, registerForPushNotifications } from '../notifications/registerPush';
import { setOnlineState } from '../online/onlineState';
import { endEtelId } from './etelIdSignIn';

// One EtelID sign-in for the whole hub. The backend's etelid_login finds the member's account and returns its
// token plus its role (customer, driver, courier, service_giver or admin). The hub keeps that here and hands the
// same login to every web app, so nobody signs in again inside a company app.
export type EtelRole = 'customer' | 'driver' | 'courier' | 'service_giver' | 'admin';

export interface HubSession {
  id: number;
  name: string;
  phone: string;
  role: EtelRole;
  etelId: string | null;
  ssoToken: string | null;
  token: string;
}

const KEY = 'etel_hub_session';
let current: HubSession | null = null;
let loaded = false;
const listeners = new Set<(s: HubSession | null) => void>();

function emit() {
  listeners.forEach((l) => l(current));
}

export function getSession(): HubSession | null {
  return current;
}

export function subscribeSession(l: (s: HubSession | null) => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export async function loadSession(): Promise<HubSession | null> {
  if (loaded) return current;
  loaded = true;
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    current = raw ? (JSON.parse(raw) as HubSession) : null;
  } catch {
    current = null;
  }
  emit();
  return current;
}

interface LoginResponse {
  token: string;
  user: { id: number; name: string; phone: string; role: EtelRole };
  etel_id?: string;
  sso_token?: string | null;
}

export async function hubSignIn(identifier: string, password: string, totp?: string): Promise<HubSession> {
  // No role is sent: any EtelID can sign in here, and the account's own role decides which apps open.
  const res = await boot<LoginResponse>(
    'etelid_login',
    { identifier, password, want_sso: 1, ...(totp ? { totp_code: totp } : {}) }, // want_sso: the Etel-ID key, for the Etel-ID page only
    { auth: false }
  );
  await setToken(res.token);
  const s: HubSession = {
    id: res.user.id,
    name: res.user.name,
    phone: res.user.phone,
    role: res.user.role,
    etelId: res.etel_id || null,
    ssoToken: res.sso_token || null,
    token: res.token,
  };
  await SecureStore.setItemAsync(KEY, JSON.stringify(s));
  current = s;
  emit();
  registerForPushNotifications().catch(() => {});
  return s;
}

export async function hubSignOut(): Promise<void> {
  await stopDriverLocationTracking().catch(() => {});
  await clearSavedPoints();
  await unregisterPushNotifications().catch(() => {});
  void endEtelId(current?.ssoToken); // the Etel-ID page signs out too; in the background, so a slow network never holds the sign-out
  await clearToken().catch(() => {});
  await SecureStore.deleteItemAsync(KEY).catch(() => {});
  setOnlineState(false);
  current = null;
  emit();
}

// The apps each account may open. Customer, Ride and EtelID are open to every account (the backend lets any EtelID
// reach the customer side); the working-role apps open only for that role. An admin opens everything.
const OPEN_TO_ALL = ['ride', 'customer', 'id'];
// Which account roles open each working-role app. The Driver app is also open to courier accounts, exactly as the Driver web app itself
// (js/driver.js) lets in 'driver', 'courier' and 'admin': many bajaj drivers hold a courier-role account, and were shown "Other role".
const ROLE_APP: Record<string, EtelRole[]> = { driver: ['driver', 'courier'], courier: ['courier'], service: ['service_giver'] };

// The accounts that can drive. Only for them may the app ask for the driver profile: the server creates a driver row for whoever asks.
export function needsDriverProfile(role: EtelRole | undefined): boolean {
  return role === 'driver' || role === 'courier';
}

export function canOpen(appKey: string, role: EtelRole | undefined): boolean {
  if (OPEN_TO_ALL.includes(appKey)) return true;
  if (!role) return false;
  if (role === 'admin') return true;
  return (ROLE_APP[appKey] || []).includes(role);
}

export const ROLE_LABEL: Record<EtelRole, string> = {
  customer: 'Customer',
  driver: 'Driver',
  courier: 'Courier',
  service_giver: 'Service giver',
  admin: 'Admin',
};

// Roles that work on the road and can go online.
export function canGoOnline(role: EtelRole | undefined): boolean {
  return role === 'driver' || role === 'courier' || role === 'service_giver';
}

const ALL_KEYS = ['etel_token', 'etel_user', 'etel_courier', 'etel_service_giver', 'etel_sso'];

// Admin pages keep their OWN sign-in, under their own names, so the app never overwrites it and the admin idle rule (15 minutes)
// applies to it alone. It is forgotten when the app is signed out or another account signs in.
const ADMIN_PAGE = `(/^(admin|staff)\\.etel\\.et$/.test(location.hostname)||/\\/admin([-.][^\\/]*)?$/.test(location.pathname))`;
const OWN_KEYS = ['etel_token', 'etel_user', 'etel_last_active', 'etel_last_active_tok'];
const forgetAdmin = OWN_KEYS.map((k) => `localStorage.removeItem('${k}__admin');`).join('');
const OWN_STORAGE =
  `var P=Storage.prototype,own=${JSON.stringify(OWN_KEYS)},n=function(s,k){return s===localStorage&&own.indexOf(k)>=0?k+'__admin':k;};` +
  `['getItem','setItem','removeItem'].forEach(function(f){var o=P[f];P[f]=function(k,v){return f==='setItem'?o.call(this,n(this,k),v):o.call(this,n(this,k));};});`;

// Runs inside each web app before it loads: puts the hub login where the web app looks for it, or clears the old
// one after the hub signed out.
export function sessionJs(s: HubSession | null): string {
  if (!s) {
    return `(function(){try{${ALL_KEYS.map((k) => `localStorage.removeItem('${k}');`).join('')}${forgetAdmin}}catch(e){}})();true;`;
  }
  const user = JSON.stringify({ id: s.id, name: s.name, phone: s.phone, role: s.role });
  return (
    `(function(){try{` +
    // An admin is also sent to the general login page (after a sign-out): that one must not get the app sign-in either, or it
    // jumps straight back to Admin, which sends them out again.
    `var admin=typeof location!=='undefined'&&(${ADMIN_PAGE}${s.role === 'admin' ? '||/\\/login(\\.html)?$/.test(location.pathname)' : ''});` +
    `if(localStorage.getItem('etel_admin_owner')!==${JSON.stringify(String(s.id))}){${forgetAdmin}localStorage.setItem('etel_admin_owner',${JSON.stringify(String(s.id))});}` +
    `if(admin){${OWN_STORAGE}return;}` +
    // The idle timer of the web pages would end the app's own sign-in (the app cannot sign these pages in again).
    `if(typeof window!=='undefined')window.__etelIdle=true;` +
    `localStorage.setItem('etel_token',${JSON.stringify(s.token)});` +
    `localStorage.setItem('etel_user',${JSON.stringify(user)});` +
    // The Etel-ID session key is never written into a page. Remove a copy left by an older version (the ETEL AI app's own
    // sign-in has a "member" in it and stays).
    `var k=localStorage.getItem('etel_sso');if(k&&k.indexOf('"member"')<0)localStorage.removeItem('etel_sso');` +
    `}catch(e){}})();true;`
  );
}

// The Etel-ID tile keeps the app's sign-in off the Etel-ID site. A customer who taps Driver or Courier there lands on a delivery
// page, and that page needs the sign-in to show the registration form instead of a login page. Customers only: a working driver
// must not get a second Driver page this way.
export function idViewSessionJs(s: HubSession | null): string {
  if (!s || s.role !== 'customer') return '';
  return `if(/^\\/delivery\\//.test(location.pathname)||/^(delivery|driver|ride|agent)\\.etel\\.et$/.test(location.hostname)){${sessionJs(s)}}`;
}

export function useSession(): HubSession | null {
  const [s, setS] = useState<HubSession | null>(current);
  useEffect(() => {
    loadSession().then(setS);
    return subscribeSession(setS);
  }, []);
  return s;
}
