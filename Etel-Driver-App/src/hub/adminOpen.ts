// ETEL Admin opens with a fingerprint (or the phone's PIN) instead of a password. The server makes a separate sign-in for the Admin
// page; it is put into that page's own storage once, so the 15-minute rule and "Sign out" on the page keep working. A phone with no
// screen lock, a cancelled fingerprint or no internet: the page asks for the password, as before.
export interface AdminSeed {
  token: string;
  user: object;
  nonce: number;
}

export interface AdminDeps {
  canLock: () => Promise<boolean>;
  unlock: () => Promise<boolean>;
  session: () => Promise<{ token?: string; user?: object }>;
  site: string;
  now: () => number;
}

export async function prepareAdmin(d: AdminDeps): Promise<{ url?: string; seed: AdminSeed | null }> {
  try {
    if (!(await d.canLock()) || !(await d.unlock())) return { seed: null };
    const s = await d.session();
    if (!s.token || !s.user) return { seed: null };
    const nonce = d.now();
    // admin-login.html sends a signed-in admin on to Admin, or to "Which admin?". The number makes the page load afresh.
    return { url: `${d.site}/admin-login.html?which=1&source=app&s=${nonce}`, seed: { token: s.token, user: s.user, nonce } };
  } catch {
    return { seed: null };
  }
}

let pending: AdminSeed | null = null;
export const setAdminSeed = (s: AdminSeed | null) => { pending = s; };
export const adminSeed = () => pending;

/** Runs before each page of the Admin app loads; writes the sign-in only the first time. */
export function seedJs(s: AdminSeed | null): string {
  if (!s) return '';
  return (
    `(function(){try{if(localStorage.getItem('etel_admin_seed')===${JSON.stringify(String(s.nonce))})return;` +
    `localStorage.setItem('etel_admin_seed',${JSON.stringify(String(s.nonce))});` +
    `localStorage.setItem('etel_token__admin',${JSON.stringify(s.token)});` +
    `localStorage.setItem('etel_user__admin',${JSON.stringify(JSON.stringify(s.user))});}catch(e){}})();true;`
  );
}
