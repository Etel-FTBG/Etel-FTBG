import type { PermKey } from './permissions';

// The words of the permission page (approved pictures A2 and A3). The permissions themselves are in permissions.ts.
export const SHORT_WHY: Record<PermKey, string> = {
  camera: 'Photos of your ID and papers',
  location: 'Trips, shops and orders near you',
  locationAlways: 'Choose "Allow all the time"',
  notifications: 'Know when a trip or order arrives',
  overlay: 'Shows the golden ETEL light',
  battery: 'So alerts are not late. Find ETEL in the list and choose "Don\'t optimise".',
  autostart: 'For Tecno, Infinix, Xiaomi',
};

export function setupWords(done: number, total: number): { line: string; button: string } {
  const left = total - done;
  return {
    line: done === 0 ? `${total} quick steps` : `${done} of ${total} done. ${left} left.`,
    button: done === 0 ? `Allow all ${total}` : left === 1 ? 'Allow the last one' : `Allow the next ${left}`,
  };
}
