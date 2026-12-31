// The owner's switches for the Driver (Admin > ETEL app > Native Driver): yes only when the server says yes AND this APK is new enough.
export interface DriverSwitch {
  on?: boolean;
  min_version_code?: number;
}

export function switchAllows(installedCode: number, sw: DriverSwitch | null | undefined): boolean {
  const min = Number(sw?.min_version_code) || 0; // 0 = the owner has not typed a number yet: nobody
  return sw?.on === true && min > 0 && installedCode >= min;
}

// The native Driver draws a phone map. APK 21 and older have no Google Maps key, and a map without a key stops the app, so the first APK that
// may open it is 22, also when the owner typed a smaller number for App GPS. Everybody else gets the web Driver, as before.
export const NATIVE_MAP_MIN_CODE = 22;

export function nativeDriverOpens(o: { code: number; sw: DriverSwitch | null | undefined; role: string | undefined; mapBlocked: boolean }): boolean {
  return (o.role === 'driver' || o.role === 'courier') && !o.mapBlocked && o.code >= NATIVE_MAP_MIN_CODE && switchAllows(o.code, o.sw);
}
