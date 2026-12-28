"""Owner freeze from the tap page: only the signed-in owner, password re-checked, freeze only."""
import os, sys
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
bad = 0
def chk(c, m):
    global bad
    print(('ok   ' if c else 'FAIL ') + m)
    bad += 0 if c else 1
def rd(p): return open(os.path.join(R, p), encoding='utf-8').read()
own = rd('EtelId/includes/class-etelid-nfc-owner.php')
nfc = rd('EtelId/includes/class-etelid-nfc.php')
tpl = rd('EtelId/templates/nfc-profile.php')
js = rd('EtelId/public/js/nfc-owner-tap.js')
em = rd('EtelId/public/js/nfc-emergency.js')
chk('etelid_nfc_tap_freeze' in own and 'verify_member_password' in own, 'tap freeze re-checks the password')
chk("(int) $who->id !== (int) $r['member']->id" in own, 'only the card owner can freeze')
chk('set_frozen( $who->id, true )' in own and 'set_frozen( $who->id, false )' not in own, 'tap page can only freeze, never unfreeze')
chk("'is_owner'" in nfc and 'public static function verify_member_password' in nfc, 'reveal tells the page who is the owner')
tapjs = open(os.path.join(R, 'EtelId/public/js/nfc-tap.js'), encoding='utf-8').read()
chk('ETELID_NFC_OWNER.show' in tapjs and 'nfc-owner-tap.js' in tpl and 'nonce:' in tapjs, 'card page loads the owner freeze button (nfc-tap.js shows it to the owner)')
chk('Tap again to FREEZE' in js and 'confirm(' not in js, 'two-tap button, no browser confirm box')
chk('color:#fff' in em and '#c62828' in em, 'emergency button readable in light and dark')
chk(all(ord(c) < 128 for c in js + own + em), 'new files are ASCII')
sys.exit(1 if bad else 0)
