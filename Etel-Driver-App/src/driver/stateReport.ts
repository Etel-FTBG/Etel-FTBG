// What the app tells the office about this phone (Admin > ETEL app > Native Driver). No React, no phone modules, so tests can load it.
// Never a position, a name or a number. It is only a note: a failure changes nothing for the driver.
export type DriverScreen = 'native' | 'web';
export interface PhoneState {
  apk: number;
  code_date?: string;
  alerts?: boolean;
  waiting?: number;
  pos_age_s?: number;
}
interface Deps {
  post: (action: string, body: Record<string, unknown>) => Promise<unknown>;
  read: () => Promise<PhoneState>;
  role: () => Promise<string | undefined>;
  now?: () => number;
}

const EVERY_MS = 5 * 60000;
const RETRY_MS = 60000;

export function createStateReport({ post, read, role, now = () => Date.now() }: Deps) {
  let nextAt = 0;
  let screen: DriverScreen | undefined;

  // A new screen is told at once. Everything else every 5 minutes; after a failure again in a minute.
  async function tell(on?: DriverScreen): Promise<void> {
    const changed = !!on && on !== screen;
    if (!changed && now() < nextAt) return;
    const was = screen;
    if (on) screen = on;
    nextAt = now() + EVERY_MS;
    try {
      const r = await role();
      if (r !== 'driver' && r !== 'courier') {
        screen = was;
        return;
      }
      await post('driver_app_state', { ...(await read()), ...(on ? { screen: on } : {}) });
    } catch {
      screen = was;
      nextAt = now() + RETRY_MS;
    }
  }

  return { tell };
}
