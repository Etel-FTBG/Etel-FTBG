"""NFC profile page wears the NEW brand badges (Pay, Madeya, Gebeya, Group), not old logos."""
import os, re, sys
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
t = open(os.path.join(R, 'EtelId/templates/nfc-profile.php'), encoding='utf-8').read()
bad = 0
def chk(c, m):
    global bad
    print(('ok   ' if c else 'FAIL ') + m)
    bad += 0 if c else 1
for n in ('etel-group-badge', 'etel-pay-badge', 'etel-madeya-badge', 'etel-gebeya-badge'):
    chk(n + '.webp' in t, n + ' used in nfc-profile.php')
    chk(os.path.getsize(os.path.join(R, 'EtelId/public/images/' + n + '.webp')) > 5000, n + ' file exists')
for old in ('etelgroup-logo.png', 'wallet/logo.png', 'etel-madeya-logo-sm', 'aria-label="Etel Gebeya"'):
    chk(old not in t, 'old logo gone: ' + old)
sys.exit(1 if bad else 0)
