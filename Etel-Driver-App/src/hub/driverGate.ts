// The owner's switches for the Driver (Admin > ETEL app > Native Driver): yes only when the server says yes AND this APK is new enough.
export interface DriverSwitch {
  on?: boolean;
  min_version_code?: number;
}

export function switchAllows(installedCode: number, sw: DriverSwitch | null | undefined): boolean {
  const min = Number(sw?.min_version_code) || 0; // 0 = the owner has not typed a number yet: nobody
  return sw?.on === true && min > 0 && installedCode >= min;
}
