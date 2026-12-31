import { Platform } from 'react-native';
import { API_BASE_URL } from '../api/client';
import { installedVersionCode } from '../../modules/etel-installer';
import { pushErrorCode, PushStage } from './pushError';

// One short note to Admin > System health > App and browser errors when ride alerts cannot be set up. No user id, no name, no number.
const ENDPOINT = API_BASE_URL.replace(/boot\.php$/, 'client-error.php');
const sent = new Set<string>();

export function reportPushProblem(stage: PushStage, err?: unknown): void {
  try {
    const code = pushErrorCode(stage, err);
    if (sent.has(code)) return;
    sent.add(code);
    const apk = installedVersionCode(); // the APK's own number: the version name also changes on old APKs, over the air
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ app: 'etelapp', kind: 'api', message: 'push_register: ' + code, page: 'ride alerts - APK ' + apk + ' - ' + Platform.OS, source: '', line: 0, stack: '', uid: 0, ua: 'ETEL app APK ' + apk }),
    }).catch(() => {});
  } catch {
    // a report must never break the app
  }
}
