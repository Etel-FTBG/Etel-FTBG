import * as SecureStore from 'expo-secure-store';
import { installedVersionCode } from '../../modules/etel-installer';
import { DriverSwitch, nativeDriverOpens } from '../hub/driverGate';
import { mapBlocked, mapTries, mapTryText } from './homeLogic';

// Is the Driver button the native Driver or the web Driver on this phone, for this account, now? (rules: hub/driverGate.ts)
const MAP_KEY = 'etel_map_try';
let sw: DriverSwitch | undefined;
let tries: string | null = null;
let loaded: Promise<void> | null = null;
let roleOf: () => string | undefined = () => undefined;

export const nativeDriver = {
  // hub/session.ts gives the role; asked here it would be a circle of imports.
  setRole(f: () => string | undefined) {
    roleOf = f;
  },
  setSwitch(next: DriverSwitch | undefined) {
    sw = next;
  },
  // The note of the map guard, read once.
  load(): Promise<void> {
    if (!loaded) loaded = SecureStore.getItemAsync(MAP_KEY).then((v) => { tries = v; }).catch(() => {});
    return loaded;
  },
  isOn: (): boolean => nativeDriverOpens({ code: installedVersionCode(), sw, role: roleOf(), mapBlocked: mapBlocked(tries, installedVersionCode()) }),
  // Saved before the map opens. False = the note could not be saved: then no map.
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
