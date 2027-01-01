import { NATIVE_MAP_MIN_CODE, switchAllows } from './driverGate';
import type { DriverSwitch } from './driverGate';

export function nativeCourierOpens(o: { code: number; sw: DriverSwitch | null | undefined; role: string | undefined; mapBlocked: boolean }): boolean {
  return o.role === 'courier' && !o.mapBlocked && o.code >= NATIVE_MAP_MIN_CODE && switchAllows(o.code, o.sw);
}
