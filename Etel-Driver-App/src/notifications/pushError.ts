// Why ride alerts could not be set up, as a short fixed code. The error text itself is never sent (it can hold a token or a number).
export type PushStage = 'permission' | 'channel' | 'token' | 'save';

export function pushErrorCode(stage: PushStage, err?: unknown): string {
  if (stage === 'permission') return 'not_allowed';
  if (stage !== 'token') return stage;
  const m = String((err as { message?: unknown })?.message ?? err ?? '');
  if (/firebase/i.test(m)) return 'no_firebase'; // the app was built without google-services.json
  if (/fcm|InvalidCredentials/i.test(m)) return 'fcm_key'; // Expo has no FCM V1 key for this app
  if (/network|timed? ?out|SERVICE_NOT_AVAILABLE|fetch/i.test(m)) return 'network';
  return 'token_other';
}
