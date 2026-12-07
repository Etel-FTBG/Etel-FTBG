"""Guards the shared "Etel apps" button: the script exists and is plain, the six logos exist, and every app page that should carry
it loads it with the right data-app. Plain checks on the source."""
import os
import re
import sys

root = os.path.abspath(os.path.join(__file__, '..', '..', '..', '..'))
read = lambda p: open(os.path.join(root, p), encoding='utf-8', errors='replace').read()
bad = []
js = open(os.path.join(root, 'delivery/js/etel-apps.js'), 'rb').read()
if re.search(rb'[^\x00-\x7F]', js) or len(js) > 30000:
    bad.append('etel-apps.js must be ASCII and under 30KB')
body = re.sub(r'/\*.*?\*/', '', js.decode('ascii', 'replace'), flags=re.S)
if re.search(r'localStorage|sessionStorage|token|password|fetch\(|XMLHttpRequest|sendBeacon', body, re.I):
    bad.append('etel-apps.js must only open links (no storage, token, password or network calls)')
for n in ('pay', 'gebeya', 'madeya', 'delivery', 'ride', 'driver'):
    if not os.path.isfile(os.path.join(root, 'delivery/img/apps/%s.webp' % n)):
        bad.append('missing logo delivery/img/apps/%s.webp' % n)
pages = {
    'pay': ['Etel.Pay/wallet/' + f + '.html' for f in ('wallet', 'profile', 'kyc', 'qr', 'login', 'send', 'topup', 'pay', 'history', 'pay-links')],
    'delivery': ['delivery/customer.html'], 'ride': ['delivery/ride/index.html'], 'driver': ['delivery/driver/index.html'],
    'madeya': ['EtelMadeya/index.php'], 'gebeya': ['EtelGebeya/app/Views/_layouts/dark.php', 'EtelGebeya/app/Views/_layouts/public.php'],
}
for app, files in pages.items():
    for f in files:
        if not re.search(r'<script src="[^"]*etel-apps\.js\?v=\d+" data-app="%s" defer></script>' % app, read(f)):
            bad.append('%s does not load the Etel apps button for %s' % (f, app))
if bad:
    print('\n'.join('FAIL ' + b for b in bad))
    sys.exit(1)
print('ok: Etel apps button wired on %d pages' % sum(len(v) for v in pages.values()))
