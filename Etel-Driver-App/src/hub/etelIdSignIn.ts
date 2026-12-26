// Signs the Etel-ID page inside the app in, without the password a second time (server: class-etelid-app-handoff.php).
// The app's own EtelID session key goes only to EtelID over https, and is never put into a web page: the page opens a
// one-time code by POST and EtelID sets its own cookie. If anything fails, the normal page opens and asks for the sign-in.
const ID_SITE = 'https://ethelmarket.com/EtelId';
const API = ID_SITE + '/wp-json/etelid/v1/app';
// The official Etel-ID address (a switch in Etel-ID settings). It has its own cookie, apart from ethelmarket.com's.
const OFFICIAL = 'https://id.etel.et';
const OPEN_AT = [OFFICIAL + '/wp-json/etelid/v1/app/open', API + '/open'];
const WAIT_MS = 6000;

export interface PostSource {
  uri: string;
  method: 'POST';
  body: string;
}

async function call(f: typeof fetch, url: string, init: RequestInit): Promise<Response> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), WAIT_MS);
  try {
    return await f(url, { ...init, signal: stop.signal });
  } finally {
    clearTimeout(timer);
  }
}

const post = (token: string): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });

export async function etelIdSource(token: string | null | undefined, f: typeof fetch = fetch): Promise<PostSource | null> {
  if (!token) return null;
  try {
    const r = await call(f, API + '/start', post(token));
    const j = (await r.json()) as { ok?: boolean; code?: string; open?: string };
    return r.ok && j.ok && /^[a-f0-9]{64}$/.test(j.code || '') ? { uri: OPEN_AT.includes(j.open || '') ? (j.open as string) : API + '/open', method: 'POST', body: 'code=' + j.code } : null;
  } catch {
    return null;
  }
}

// Sign-out: end the app's EtelID session and the page's one. On Android, fetch uses the same cookies as the web pages, so
// opening /logout/ signs the page out. It never stops the app's own sign-out.
export async function endEtelId(token: string | null | undefined, f: typeof fetch = fetch): Promise<void> {
  if (token) await call(f, API + '/end', post(token)).catch(() => {});
  await call(f, ID_SITE + '/logout/', { credentials: 'include' }).catch(() => {});
  await call(f, OFFICIAL + '/logout/', { credentials: 'include' }).catch(() => {});
}
