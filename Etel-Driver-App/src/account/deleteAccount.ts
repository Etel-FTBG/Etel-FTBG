// "Delete my account" from the Account page. It sends a request to the ETEL team (Admin), who check it is really the owner
// and then delete. Nothing is deleted by the tap itself.
import { requestAccountDeletion } from '../api/account';
import { DELETE_ACCOUNT_URL } from '../legal/links';

interface Button { text: string; style?: 'cancel' | 'destructive'; onPress?: () => void | Promise<void> }
export interface DeleteUi {
  alert: (title: string, message: string, buttons?: Button[]) => void;
  translate: (s: string) => string;
  openPage: (url: string, title: string) => void; // inside the app
}

let sending = false;

export function askDeleteAccount(who: { name?: string; phone?: string; role?: string }, ui: DeleteUi): void {
  const tr = ui.translate;
  ui.alert(
    tr('Delete my account?'),
    tr('This sends a request to the ETEL team. After they confirm it is you, your account and personal data are deleted. Trip and payment records are kept only as long as the law requires. Finish active trips and spend your wallet balance first.'),
    [
      { text: tr('Cancel'), style: 'cancel' },
      {
        text: tr('Send request'),
        style: 'destructive',
        onPress: async () => {
          if (sending) return;
          sending = true;
          try {
            await requestAccountDeletion({ name: who.name, phone: who.phone, role: who.role });
            ui.alert(tr('Request sent'), tr('We will contact you within 5 business days to confirm it is you.'));
          } catch {
            ui.alert(tr('Could not send'), tr('Check your connection and try again, or open the deletion page.'), [
              { text: tr('Cancel'), style: 'cancel' },
              { text: tr('Open the page'), onPress: () => ui.openPage(DELETE_ACCOUNT_URL, 'Delete my account') },
            ]);
          } finally {
            sending = false;
          }
        },
      },
    ],
  );
}
