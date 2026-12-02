"""NFC page premium look: files exist, are linked, ASCII, small; behaviour untouched."""
import os, re, sys
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
bad = 0
def chk(c, m):
    global bad
    print(('ok   ' if c else 'FAIL ') + m)
    bad += 0 if c else 1
def rd(p): return open(os.path.join(R, p), encoding='utf-8').read()
t = rd('EtelId/templates/nfc-profile.php')
css = rd('EtelId/public/css/nfc-premium.css')
js = rd('EtelId/public/js/nfc-premium.js')
chk('public/css/nfc-premium.css' in t, 'css linked in nfc-profile.php')
chk('public/js/nfc-premium.js' in t, 'js linked in nfc-profile.php')
chk(t.index('nfc-premium.css') > t.index('etelid-theme.css'), 'premium css loads after theme css')
for n, s in (('css', css), ('js', js)):
    chk(all(ord(c) < 128 for c in s), n + ' is ASCII')
    chk(len(s.encode()) < 30000, n + ' under 30KB')
for sel in ('.nfc-svc-row', '.nfc-svc-icon', '.nfc-link-item', '.nfc-link-badge', 'prefers-reduced-motion'):
    chk(sel in css, 'css covers ' + sel)
chk('fetch(' not in js and 'XMLHttpRequest' not in js, 'js makes no server calls')
chk('try' in js, 'js guards localStorage')
chk('#nfc-step-gate' in css and 'nfc-btn.primary.nfc-svc-row' in css, 'css covers sign-in gate and wins over the light theme')
chk('etelid_nfc_ident' in js and 'np-eye' in js, 'js: remember Etel-ID and show-password')
chk('nfc-gate-pass' in js and 'setItem(IDENT, ident.value)' in js and 'pass.value' not in js, 'js never stores the password')
chk(css.count('{') == css.count('}'), 'css braces balanced')
chk('data-stage="pickup"' in t and 'id="nfc-links-grid"' in t, 'service rows and links grid still in the page')
sys.exit(1 if bad else 0)
