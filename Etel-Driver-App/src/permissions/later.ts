// Nobody is locked out by a phone permission (some phones can not allow one of them at all). The permission page can be passed with
// "allow later"; the home screen then reminds, and the reminder can be closed for a few days.
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';

const LATER_KEY = 'etel_perm_later';
const HIDE_KEY = 'etel_perm_hide_until';
export const HIDE_MS = 3 * 24 * 60 * 60 * 1000;

/** The full page: at first open, or when the person taps the reminder. `force` is the owner's switch. */
export const showSetup = (force: boolean, missing: number, saidLater: boolean, reopened: boolean) => force && missing > 0 && (reopened || !saidLater);
/** The small card on the home screen. */
export const showReminder = (force: boolean, missing: number, hideUntil: number, now: number) => force && missing > 0 && now >= hideUntil;

export const readLater = async () => !!(await SecureStore.getItemAsync(LATER_KEY).catch(() => null));
export const saveLater = () => SecureStore.setItemAsync(LATER_KEY, '1').catch(() => {});
export const readHideUntil = async () => Number(await SecureStore.getItemAsync(HIDE_KEY).catch(() => null)) || 0;
export const saveHideUntil = (at: number) => SecureStore.setItemAsync(HIDE_KEY, String(at)).catch(() => {});

let reopened = false;
const listeners = new Set<(open: boolean) => void>();
export function openSetup(open = true) {
  reopened = open;
  listeners.forEach((f) => f(open));
}
export function useReopened(): boolean {
  const [open, setOpen] = useState(reopened);
  useEffect(() => {
    listeners.add(setOpen);
    setOpen(reopened);
    return () => { listeners.delete(setOpen); };
  }, []);
  return open;
}
