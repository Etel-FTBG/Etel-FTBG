import { boot } from '../api/client';
import { getDriverProfile } from '../api/driver';
import { followCompany, setCompanyOnline } from '../hub/companies';
import { homeState, HomeState, noAnswer } from './homeLogic';

// Go online and go offline. Each is sent to the server ONCE. When the answer does not come, the server is asked what the state is now.
async function askState(): Promise<HomeState> {
  const r = await getDriverProfile();
  return homeState(r.driver, r.active_ride as { status?: string } | null);
}

export async function goOnlineOnce(): Promise<void> {
  try {
    await setCompanyOnline('ride', true, true);
  } catch (e) {
    if (!noAnswer(e)) throw e;
    const now = await askState().catch(() => null);
    if (now !== 'online' && now !== 'trip') throw e;
    await followCompany('ride', true, true);
  }
}

export async function goOfflineOnce(): Promise<void> {
  try {
    await boot('driver_go_offline', {});
  } catch (e) {
    if (!noAnswer(e)) throw e;
    const now = await askState().catch(() => null);
    if (now !== 'offline') throw e; // still online, or not known: do not show "offline" while riders can still find the driver
  }
  await followCompany('ride', false);
}
