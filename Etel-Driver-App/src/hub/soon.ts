// The website's Coming Soon switch, asked by the app too (the same answer the web pages use). The last answer is kept on the phone;
// when the check fails the old one stays, and with no answer at all the app opens as usual (the server still protects the data).
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { SITE_ORIGIN } from './apps';

export const SOON_URL = SITE_ORIGIN.replace(/\/delivery$/, '') + '/EtelGroup/api/soon_status.php';
const KEY = 'etel_soon';

export interface Soon {
  closed: boolean;
  en: string;
  am: string;
}

export function readSoon(d: unknown): Soon | null {
  const j = d as { on?: unknown; allowed?: unknown; message_en?: unknown; message_am?: unknown } | null;
  if (!j || typeof j !== 'object' || typeof j.on !== 'boolean') return null;
  return { closed: j.on && j.allowed === false, en: String(j.message_en || ''), am: String(j.message_am || '') };
}

// `again` changes (pull to refresh) and coming back to the app ask once more.
export function useSoon(again: boolean): Soon | null {
  const [soon, setSoon] = useState<Soon | null>(null);
  useEffect(() => {
    let live = true;
    let answered = false;
    const ask = () => {
      fetch(SOON_URL, { headers: { 'Cache-Control': 'no-cache' } })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          const s = readSoon(d);
          if (!s || !live) return;
          answered = true;
          setSoon(s);
          SecureStore.setItemAsync(KEY, JSON.stringify(d)).catch(() => {});
        })
        .catch(() => {});
    };
    SecureStore.getItemAsync(KEY)
      .then((raw) => {
        const s = raw ? readSoon(JSON.parse(raw)) : null;
        if (s && live && !answered) setSoon(s);
      })
      .catch(() => {});
    ask();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') ask(); });
    return () => {
      live = false;
      sub.remove();
    };
  }, [again]);
  return soon;
}
