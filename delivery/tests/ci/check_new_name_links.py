"""Old links to the new names (24 Dec 2026): driver.etel.et, agent.etel.et, equb.etel.et in menus, the Hub list and the welcome SMS. ASCII only.
Dagi chose "safe links only": links that start a NEW visit move to the new names. Everything that would sign a person out stays on the old address:
the push notification links (ride.etel.et/driver/), the redirect rules (etel-ride-home.js, etel-host-base.js) and the admin links.
Behaviour: delivery/tests/ui_new_name_links.js (by hand)."""
import os
import re

ROOT = __file__.rsplit('/delivery/tests/', 1)[0]
bad = []


def read(rel):
    p = os.path.join(ROOT, rel)
    if not os.path.exists(p):
        bad.append('missing file: ' + rel)
        return ''
    return open(p, encoding='utf-8', errors='replace').read()


def need(txt, needle, why):
    if needle not in txt:
        bad.append(why)


apps, hub, nav, reg = read('delivery/js/etel-apps.js'), read('delivery/api/lib/hub_apps.php'), read('EtelGebeya/admin-nav.js'), read('delivery/js/admin-driver-register.js')
# moved to the new names
need(apps, "url: 'https://driver.etel.et/'", 'etel-apps.js: the Etel Driver menu link must be https://driver.etel.et/')
need(hub, "'https://driver.etel.et/', 'Driver and courier accounts'", 'hub_apps.php: the driver address must be https://driver.etel.et/')
need(hub, "'https://equb.etel.et/', 'Equb members only'", 'hub_apps.php: the Equb address must be https://equb.etel.et/')
need(hub, "'https://agent.etel.et/', 'Approved agents only'", 'hub_apps.php: the Agent address must be https://agent.etel.et/')
need(nav, "'https://driver.etel.et/'", 'admin-nav.js (Gebeya): the Etel Driver link must be https://driver.etel.et/')
need(reg, 'Open the ETEL Driver app: https://driver.etel.et/', 'admin-driver-register.js: the welcome SMS must send new drivers to https://driver.etel.et/')
for f, txt in (('etel-apps.js', apps), ('hub_apps.php', hub), ('admin-nav.js', nav), ('admin-driver-register.js', reg)):
    if 'ride.etel.et/driver' in txt:
        bad.append(f + ': an old driver link (ride.etel.et/driver) is still there')
# NOT moved on purpose: nobody is signed out
for f in ('delivery/api/lib/ride_offer.php', 'delivery/api/lib/ride_group.php', 'delivery/api/controllers/RideController.php', 'delivery/api/cron_dispatch_scheduled.php'):
    need(read(f), 'https://ride.etel.et/driver/', f + ': push links must stay on ride.etel.et/driver/ (a new address is not signed in)')
need(read('delivery/js/etel-ride-home.js'), 'ride.etel.et/driver/', 'etel-ride-home.js: the redirect rules must stay on the old address')
need(apps, "{ id: 'ride',     name: 'Etel Ride',      url: 'https://ride.etel.et/' }", 'etel-apps.js: the Ride link is not part of this step')
need(nav, "'https://ride.etel.et/admin'", 'admin-nav.js: the Delivery admin link keeps the signed-in address')
# cache numbers
for f, pat, low in (('delivery/js/etel-apps.js', None, None),):
    pass
pages = []
for dp, dn, fn in os.walk(ROOT):
    if any(x in dp for x in ('/.git', 'node_modules', '/tests')):
        continue
    for n in fn:
        if n.endswith(('.html', '.php')):
            p = os.path.join(dp, n)
            try:
                s = open(p, encoding='utf-8', errors='replace').read()
            except OSError:
                continue
            for m in re.finditer(r'etel-apps\.js\?v=(\d+)', s):
                pages.append((p, int(m.group(1))))
if not pages:
    bad.append('no page loads etel-apps.js any more?')
for p, v in pages:
    if v < 3:
        bad.append(p.replace(ROOT + '/', '') + ': etel-apps.js must be loaded as ?v=3 or higher')
m = re.search(r'admin-nav\.js\?v=(\d+)', read('EtelGebeya/admin.html'))
if not m or int(m.group(1)) < 6:
    bad.append('EtelGebeya/admin.html: admin-nav.js must be ?v=6 or higher')
m = re.search(r'admin-driver-register\.js\?v=(\d+)', read('delivery/admin.html'))
if not m or int(m.group(1)) < 5:
    bad.append('delivery/admin.html: admin-driver-register.js must be ?v=5 or higher')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", read('delivery/sw.js'))
if not m or int(m.group(1)) < 446:
    bad.append('delivery/sw.js: CACHE_NAME must be etel-v446 or higher')
m = re.search(r"CACHE\s*=\s*'etelpay-v(\d+)'", read('Etel.Pay/wallet/sw.js'))
if not m or int(m.group(1)) < 32:
    bad.append('Etel.Pay/wallet/sw.js: CACHE must be etelpay-v32 or higher')
if any(ord(c) > 127 for c in hub):
    bad.append('hub_apps.php: ASCII only')

if bad:
    print('FAIL: %d problem(s)' % len(bad))
    for b in bad:
        print('  - ' + b)
    raise SystemExit(1)
print('OK: the links to the new names are wired')
