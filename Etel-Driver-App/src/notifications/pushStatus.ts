// Can this phone really get ride alerts while the app is closed? No phone modules here, so tests can load it.
// The bell on the home card is only the driver's wish. 'ready' = the server has this phone's alert address.
export type PushStatus = 'unknown' | 'ready' | 'failed';

let status: PushStatus = 'unknown';
const listeners = new Set<(s: PushStatus) => void>();

export function getPushStatus(): PushStatus {
  return status;
}

export function setPushStatus(s: PushStatus): void {
  if (s === status) return;
  status = s;
  listeners.forEach((l) => l(s));
}

export function subscribePushStatus(l: (s: PushStatus) => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

// The second half of "Online · alerts on". Nothing is said while we do not know yet.
export function alertWords(bellOn: boolean, s: PushStatus): string {
  if (!bellOn) return 'alerts off';
  return s === 'ready' ? 'alerts on' : s === 'failed' ? 'alerts not ready' : '';
}
