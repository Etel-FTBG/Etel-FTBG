"""NFC emergency info: opt-in, minimal, needs an active card, owner can see views, freeze button works in app web views."""
import os, sys
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
bad = 0
def chk(c, m):
    global bad
    print(('ok   ' if c else 'FAIL ') + m)
    bad += 0 if c else 1
def rd(p): return open(os.path.join(R, p), encoding='utf-8').read()
em = rd('EtelId/includes/class-etelid-nfc-emergency.php')
main = rd('EtelId/etel-id.php')
portal = rd('EtelId/templates/portal.php')
tpl = rd('EtelId/templates/nfc-profile.php')
pj = rd('EtelId/public/js/portal-emerg.js')
ev = rd('EtelId/templates/portal/emergency.php')
nj = rd('EtelId/public/js/nfc-emergency.js')
fj = rd('EtelId/public/js/portal-nfcmanage.js')
chk('class-etelid-nfc-emergency.php' in main and 'EtelID_NFC_Emergency::init()' in main, 'class loaded and started')
chk("check_ajax_referer( 'etelid_auth'" in em, 'owner get/save need the signed-in member')
chk('resolve_token' in em, 'finder view needs a real tap of an active card')
chk("'on'      => ! empty" in em and 'return null' in em, 'off by default and nothing shown when off')
chk('wp_ajax_nopriv_etelid_nfc_emerg_view' in em, 'finder needs no sign-in')
chk('Your emergency info was viewed' in em, 'every view is written to the owner activity')
chk('full_name' not in em and 'photo_url' not in em and 'etel_id' not in em and 'etelid_number' not in em, 'no name, photo or Etel-ID can leave')
chk('templates/portal/emergency.php' in portal and 'eid-emerg-view' in ev and 'portal-emerg.js' in ev and 'etelid_nfc_emerg_save' in pj, 'portal has the Emergency info view (Premium v2: one editor, with a switch per field)')
tapjs = rd('EtelId/public/js/nfc-tap.js')
chk('nfc-emergency.js' in tpl and 'ETELID_NFC_EM' in tapjs, 'card page loads the emergency button (its settings come from nfc-tap.js)')
chk('frozen by its owner' in tpl, 'frozen card says so')
chk('confirm(' not in fj, 'freeze button does not rely on window.confirm')
chk(all(ord(c) < 128 for c in em + pj + nj + fj + ev), 'new files are ASCII')
chk(all(len(x.encode()) < 30000 for x in (em, pj, nj, fj, ev)), 'new files under 30KB')
sys.exit(1 if bad else 0)
