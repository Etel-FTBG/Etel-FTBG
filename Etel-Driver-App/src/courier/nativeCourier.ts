import * as SecureStore from 'expo-secure-store';
import { installedVersionCode } from '../../modules/etel-installer';
import { mapBlocked, mapTries, mapTryText } from '../driver/homeLogic';
import type { DriverSwitch } from '../hub/driverGate';
import { nativeCourierOpens } from '../hub/courierGate';

const MAP_KEY = 'etel_courier_map_try';
let sw: DriverSwitch | undefined;
let tries: string | null = null;
let loaded: Promise<void> | null = null;
let roleOf: () => string | undefined = () => undefined;

export const nativeCourier = {
  setRole(f: () => string | undefined) {
    roleOf = f;
  },
  setSwitch(next: DriverSwitch | undefined) {
    sw = next;
  },
  load(): Promise<void> {
    if (!loaded) loaded = SecureStore.getItemAsync(MAP_KEY).then((v) => { tries = v; }).catch(() => {});
    return loaded;
  },
  isOn: (): boolean => {
    const code = installedVersionCode();
    return nativeCourierOpens({ code, sw, role: roleOf(), mapBlocked: mapBlocked(tries, code) });
  },
  async mapOpens(): Promise<boolean> {
    const code = installedVersionCode();
    const next = mapTryText(code, mapTries(tries, code) + 1);
    try {
      await SecureStore.setItemAsync(MAP_KEY, next);
      tries = next;
      return true;
    } catch {
      return false;
    }
  },
  mapIsFine() {
    if (tries === null) return;
    tries = null;
    SecureStore.deleteItemAsync(MAP_KEY).catch(() => {});
  },
};
