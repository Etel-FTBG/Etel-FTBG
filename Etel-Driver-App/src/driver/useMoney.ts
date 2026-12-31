import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { Alert } from '../i18n';
import { success } from '../utils/haptics';

// The last answers stay while the app runs (one list for each person), so a page is not empty when it opens again.
const kept = new Map<string, unknown>();
export interface Loaded<T> { data: T | null; fresh: boolean; fail: boolean; busy: boolean; reload: () => Promise<void>; put: (data: T) => void }

// One question to the server for a page: asked when the page opens and when the app comes back to the front. fresh = the last answer came.
export function useLoad<T>(user: number, name: string, ask: () => Promise<T>): Loaded<T> {
  const key = user + ':' + name;
  const [s, set] = useState<Omit<Loaded<T>, 'reload' | 'put'>>({ data: (kept.get(key) as T) ?? null, fresh: false, fail: false, busy: true });
  const alive = useRef(true);
  const turn = useRef(0);
  const run = useRef(ask);
  run.current = ask;
  const reload = useCallback(async () => {
    const mine = ++turn.current;
    set((x) => ({ ...x, busy: true }));
    const r = await run.current().then((data) => ({ data, ok: true as const }), () => ({ ok: false as const }));
    if (!alive.current || mine !== turn.current) return;
    if (r.ok) kept.set(key, r.data);
    set((x) => (r.ok ? { data: r.data, fresh: true, fail: false, busy: false } : { ...x, fresh: false, fail: true, busy: false }));
  }, [key]);
  useEffect(() => {
    alive.current = true;
    reload();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') reload(); });
    return () => {
      alive.current = false;
      sub.remove();
    };
  }, [reload]);
  // The answer of a write is newer than a question that is still on its way.
  const put = useCallback((data: T) => {
    turn.current++;
    kept.set(key, data);
    if (alive.current) set({ data, fresh: true, fail: false, busy: false });
  }, [key]);
  return { ...s, reload, put };
}

export interface Say { text: string; bad?: boolean }
// One money action: first the question, then the action ONCE. onBusy: a new ride does not open over the question or while the money is on its way.
export function useSend(onBusy: (busy: boolean) => void) {
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState<Say | null>(null);
  const lock = useRef(false);
  const hold = (on: boolean) => { lock.current = on; onBusy(on); };
  const run = async (act: () => Promise<Say | null>) => {
    hold(true);
    setBusy(true);
    try {
      const done = await act();
      setSay(done);
      if (done && !done.bad) success();
    } catch (e) {
      setSay({ text: e instanceof Error && e.message ? e.message : 'Could not send. Check the details and try again.', bad: true });
    } finally {
      setBusy(false);
      hold(false);
    }
  };
  const ask = (title: string, text: string, yes: string, act: () => Promise<Say | null>) => {
    if (lock.current) return;
    hold(true);
    setSay(null);
    Alert.alert(title, text, [
      { text: 'Back', style: 'cancel', onPress: () => hold(false) },
      { text: yes, onPress: () => run(act) },
    ], { cancelable: true, onDismiss: () => hold(false) });
  };
  return { busy, say, setSay, ask, run: (act: () => Promise<Say | null>) => { if (!lock.current) run(act); } };
}
