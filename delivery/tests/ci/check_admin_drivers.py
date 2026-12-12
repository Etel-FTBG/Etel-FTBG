"""Guards the Admin Drivers page (Phase 2, picture 4).

The new list sits on top of #panel-ridedrivers; the old Drivers page (live map, approvals, ID review, Add driver) stays under "More details". It must:
  - be linked in admin.html after the Orders page (css and two js files, with ?v) and the service worker cache bumped
  - draw the six tabs, the search, period, vehicle and more filters, Columns, Export CSV and the gold "Add driver" button
  - keep the old tools: suspend, let drive again, the review/approve form and Add driver (the old page draws into #rdv-old)
  - show the cash owed note, this week, ready to drive and history in the drawer, never a commission or a fee percentage
  - on the server: the three actions routed in boot.php, users.view for looking, users.manage for the reminder, the library only reads
  - follow the design rules: no emoji, no purple, no gradient, no glow; PHP ASCII only, files under 30KB; the smoke test runs in CI
"""
import os
import re
import sys

root = __file__.rsplit('/tests/', 1)[0]
bad = []


def read(p):
    path = os.path.join(root, p)
    if not os.path.exists(path):
        bad.append('missing file: ' + p)
        return ''
    with open(path, encoding='utf-8') as f:
        return f.read()


html = read('admin.html')
sw = read('sw.js')
js = read('js/admin-drv.js')
dr = read('js/admin-drv-dr.js')
css = read('css/admin-drv.css')
lib = read('api/lib/admin_drivers_page.php')
ctl = read('api/controllers/AdminDriversPageController.php')
boot = read('api/boot.php')
runner = read('tests/ci/run_integration.sh')

FILES = ('js/admin-drv.js', 'js/admin-drv-dr.js', 'css/admin-drv.css', 'api/lib/admin_drivers_page.php', 'api/controllers/AdminDriversPageController.php')
for p in FILES:
    path = os.path.join(root, p)
    if os.path.exists(path) and os.path.getsize(path) > 30 * 1024:
        bad.append(p + ' is over 30KB')
for p in FILES[3:]:
    path = os.path.join(root, p)
    if os.path.exists(path) and any(b > 127 for b in open(path, 'rb').read()):
        bad.append(p + ' must be ASCII only')


def pos(s):
    return html.find(s)


for need in ('css/admin-drv.css?v=', 'js/admin-drv.js?v=', 'js/admin-drv-dr.js?v='):
    if pos(need) < 0:
        bad.append('admin.html must link ' + need)
if pos('js/admin-drv.js?v=') < pos('js/admin-ord.js?v=') or pos('js/admin-drv-dr.js?v=') < pos('js/admin-drv.js?v='):
    bad.append('js/admin-drv.js must load after js/admin-ord.js, and admin-rid-dr.js after admin-rid.js')
if pos('css/admin-drv.css?v=') < pos('css/admin-ord.css?v='):
    bad.append('css/admin-drv.css must load after css/admin-ord.css')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
if not m or int(m.group(1)) < 373:
    bad.append('sw.js CACHE_NAME must be etel-v373 or later (Drivers page added)')

# ---------- the page ----------
for need in ("'All'", "'Online'", "'Waiting approval'", "'Documents'", "'Over cash limit'", "'Suspended'", 'Add driver', 'data-add', 'Export CSV', 'Columns', 'More filters',
             'Vehicle: any', 'Owed to Etel', 'Cash paused', 'More details', 'drvp-more', 'rdv-old', 'oldClick', 'admin_drivers_page', 'csvCell', 'admin:filter', 'trSel', 'drvp-cols'):
    if need not in js:
        bad.append('js/admin-drv.js is missing: ' + need)
if 'ordp-btn main' not in js:
    bad.append('"Add driver" must be the one gold main button')
for need in ('admin_driver_extra', 'admin_driver_remind', 'admin_suspend_driver', 'admin_unsuspend_driver', 'Send pay reminder', 'This week', 'Ready to drive', 'History',
             'owed to Etel', "'Escape'", 'users.manage', 'data-review', 'oldClick'):
    if need not in dr:
        bad.append('js/admin-drv-dr.js is missing: ' + need)
for src, name in ((js, 'js/admin-drv.js'), (dr, 'js/admin-drv-dr.js')):
    if re.search(r'commission|fee_pct|platform_fee', src, re.I):
        bad.append(name + ' must not show commission or fee')
old = read('js/admin-ride-drivers.js')
if "getElementById('rdv-old')" not in old:
    bad.append('js/admin-ride-drivers.js must draw into #rdv-old when the new page has folded it')
for need in ("admin_suspend_driver", "admin_unsuspend_driver", "data-review", "data-add", "admin_approve_driver_identity"):
    if need not in old:
        bad.append('the old Drivers page lost: ' + need)
SAFE = re.compile(r"(?:esc|fmt|pill|vname|mask)\([^()]*(?:\([^()]*\)[^()]*)*\)")
for name, src in (('js/admin-drv.js', js), ('js/admin-drv-dr.js', dr)):
    for ln in src.split('\n'):
        if 'innerHTML' not in ln and "'<" not in ln:
            continue
        rest = SAFE.sub('', ln)
        rest = re.sub(r"\bif \([^)]*\)", '', rest)
        rest = re.sub(r"\(?[a-z]\.[a-z_]+ \?", '', rest)     # a condition is not output
        for m2 in re.finditer(r"\b(r\.name|r\.plate|d\.name|d\.plate|d\.suspended_reason|i\.label|i\.text|h\.text|a\.msg)\b", rest):
            bad.append(name + ' puts ' + m2.group(1) + ' into HTML without esc(): ' + ln.strip()[:80])

# ---------- the server ----------
for a in ('admin_drivers_page', 'admin_driver_extra', 'admin_driver_remind'):
    if "case '" + a + "'" not in boot:
        bad.append('api/boot.php does not route ' + a)
    if "case '" + a + "'" not in ctl:
        bad.append('controller is missing ' + a)
if 'AdminDriversPageController.php' not in boot:
    bad.append('api/boot.php must require AdminDriversPageController.php')
if ctl.count("'users.view'") < 2 or "'users.manage'" not in ctl:
    bad.append('look-ups need users.view and the reminder needs users.manage')
if 'INTERVAL 6 HOUR' not in ctl or 'owed' not in ctl:
    bad.append('the reminder must be refused inside 6 hours and for a driver who owes nothing')
if re.search(r'\b(INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|REPLACE\s+INTO|ALTER\s+TABLE|DROP\s+TABLE)', lib, re.I):
    bad.append('api/lib/admin_drivers_page.php must only read')
if re.search(r'commission_owed|commission', lib.replace('commission_amt', ''), re.I):
    bad.append('api/lib/admin_drivers_page.php must not return commission')

# ---------- design rules ----------
for name, src in (('js/admin-drv.js', js), ('js/admin-drv-dr.js', dr), ('css/admin-drv.css', css)):
    if re.search(r'[\U0001F300-\U0001FAFF☀-➿]', src):
        bad.append(name + ' has an emoji')
    if re.search(r'gradient|purple|violet', src, re.I):
        bad.append(name + ' has a gradient or purple')
    if re.search(r'text-shadow\s*:\s*[^n;!][^;]*;', src):
        bad.append(name + ' has a glow')
for m3 in re.finditer(r'font(?:-size)?\s*:[^;]*?\b(\d+)px', css):
    if int(m3.group(1)) < 13 and 'var(--fs' not in m3.group(0):
        bad.append('css/admin-drv.css has text under 13px: ' + m3.group(0))

# ---------- the smoke test runs in CI ----------
if 'admin_drivers_smoke.py' not in runner:
    bad.append('tests/ci/run_integration.sh must run tests/admin_drivers_smoke.py')

if bad:
    print('check_admin_drivers: FAILED')
    for b in bad:
        print('  - ' + b)
    sys.exit(1)
print('check_admin_drivers: ok')
