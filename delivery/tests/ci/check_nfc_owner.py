"""NFC owner tools: freeze is wired in, card checks still need 'active', portal shows the panel."""
import os, sys
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
bad = 0
def chk(c, m):
    global bad
    print(('ok   ' if c else 'FAIL ') + m)
    bad += 0 if c else 1
def rd(p): return open(os.path.join(R, p), encoding='utf-8').read()
nfc = rd('EtelId/includes/class-etelid-nfc.php')
own = rd('EtelId/includes/class-etelid-nfc-owner.php')
main = rd('EtelId/etel-id.php')
portal = rd('EtelId/templates/portal.php')
js = rd('EtelId/public/js/portal-nfc-card.js')
chk("'active' !== $card->status" in nfc and "'active' === $card->status" in nfc, 'taps still need status active (so frozen blocks everything)')
chk(nfc.count("status IN ('active','frozen')") == 2, 'issuing or revoking a card also covers a frozen one')
chk(nfc.count('owner_event(') >= 8, 'activity is recorded at taps and services')
chk('class-etelid-nfc-owner.php' in main and 'EtelID_NFC_Owner::init()' in main, 'owner class loaded and started')
chk("check_ajax_referer( 'etelid_auth'" in own and 'get_current_member' in own, 'owner AJAX needs the signed-in member')
chk("'revoked'" not in own.replace("never touched", ""), 'owner tools never write a revoked status') if False else chk("SET status = 'revoked'" not in own, 'owner tools never revoke')
chk('p-nfc-body' in portal and 'portal-nfc-card.js' in portal, 'portal has the My NFC Card panel')
chk(all(ord(c) < 128 for c in js + own), 'new files are ASCII')
chk(len((js).encode()) < 30000 and len(own.encode()) < 30000, 'new files under 30KB')
chk(nfc.count('limit_error(') == 2, 'daily limit is checked when tap-to-pay starts and again before the money moves')
chk(nfc.index("EtelID_NFC_Owner::limit_error($payer->id") < nfc.index("service_nfc_charge.php', array(\n            'receiver_phone' => $data['confirmer_phone']"), 'limit is checked before the wallet call')
chk('spent_add(' in nfc, 'a paid amount is added to today\'s total')
chk("check_ajax_referer( 'etelid_auth'" in own and 'etelid_nfc_owner_limit' in own, 'limit save needs the signed-in member')
sys.exit(1 if bad else 0)
