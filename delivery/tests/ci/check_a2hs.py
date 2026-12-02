"""Add to Home Screen card: in the portal, safe, ASCII."""
import os, sys
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
bad = 0
def chk(c, m):
    global bad
    print(('ok   ' if c else 'FAIL ') + m)
    bad += 0 if c else 1
def rd(p): return open(os.path.join(R, p), encoding='utf-8').read()
portal = rd('EtelId/templates/portal.php')
js = rd('EtelId/public/js/portal-a2hs.js')
chk('p-a2hs-body' in portal and 'portal-a2hs.js' in portal, 'portal has the Add to Home Screen card')
chk('beforeinstallprompt' in js and 'display-mode: standalone' in js, 'Android install button and already-installed check')
chk('Add to Home Screen' in js and 'Safari' in js, 'iPhone steps shown')
chk('localStorage' not in js and 'password' not in js.lower(), 'stores nothing, touches no password')
chk(all(ord(c) < 128 for c in js), 'ASCII only')
chk(len(js.encode()) < 30000, 'under 30KB')
sys.exit(1 if bad else 0)
