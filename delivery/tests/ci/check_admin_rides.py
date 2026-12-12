"""Guards the Admin Rides page (Phase 2, picture 3).

The new list sits on top of #panel-rides; every old ride tool stays under "More details". It must:
  - be linked in admin.html after the Orders page (css and two js files, with ?v) and the service worker cache bumped
  - draw the six tabs, the search, period, vehicle and more filters, Columns, Export CSV and the gold "Book a ride" button
  - keep the old tools: admin_cancel_ride, the manual completion form, the phone dispatch booking form and the old panel parts
    (folded, not deleted)
  - show the over-quote alert in the drawer and never show a commission or a fee percentage
  - on the server: both actions routed in boot.php, rides.view needed, the library only reads (no INSERT/UPDATE/DELETE)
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
js = read('js/admin-rid.js')
dr = read('js/admin-rid-dr.js')
css = read('css/admin-rid.css')
lib = read('api/lib/admin_rides_page.php')
ctl = read('api/controllers/AdminRidesPageController.php')
boot = read('api/boot.php')
runner = read('tests/ci/run_integration.sh')

FILES = ('js/admin-rid.js', 'js/admin-rid-dr.js', 'css/admin-rid.css', 'api/lib/admin_rides_page.php', 'api/controllers/AdminRidesPageController.php')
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


for need in ('css/admin-rid.css?v=', 'js/admin-rid.js?v=', 'js/admin-rid-dr.js?v='):
    if pos(need) < 0:
        bad.append('admin.html must link ' + need)
if pos('js/admin-rid.js?v=') < pos('js/admin-ord.js?v=') or pos('js/admin-rid-dr.js?v=') < pos('js/admin-rid.js?v='):
    bad.append('js/admin-rid.js must load after js/admin-ord.js, and admin-rid-dr.js after admin-rid.js')
if pos('css/admin-rid.css?v=') < pos('css/admin-ord.css?v='):
    bad.append('css/admin-rid.css must load after css/admin-ord.css')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
if not m or int(m.group(1)) < 372:
    bad.append('sw.js CACHE_NAME must be etel-v372 or later (Rides page added)')

# ---------- the page ----------
for need in ("'All'", "'Searching'", "'On trip'", "'Completed'", "'Cancelled'", "'Over quote'", 'Book a ride', 'data-book', 'Export CSV', 'Columns', 'More filters',
             'Vehicle: any', 'None yet', 'More details', 'ridp-more', 'admin_rides_page', 'csvCell', 'admin:filter', 'trSel', "'pd-phone'", 'ridp-cols'):
    if need not in js:
        bad.append('js/admin-rid.js is missing: ' + need)
if 'ordp-btn main' not in js:
    bad.append('"Book a ride" must be the one gold main button')
for need in ('admin_ride_extra', 'admin_cancel_ride', 'ridesShowManualComplete', 'The meter went far past the quote', 'over quote', 'Call rider',
             "'Escape'", 'role="menuitem"', 'rides.manage', 'rides.book', 'Fare'):
    if need not in dr:
        bad.append('js/admin-rid-dr.js is missing: ' + need)
for src, name in ((js, 'js/admin-rid.js'), (dr, 'js/admin-rid-dr.js')):
    if re.search(r'commission|fee_pct|platform_fee', src, re.I):
        bad.append(name + ' must not show commission or fee')
# the old panel parts are still in admin.html
for need in ('id="rides-pro"', 'id="rides-ops-pro"', 'id="pd-phone"', 'phoneDispatchBook()'):
    if need not in html:
        bad.append('admin.html lost an old Rides part: ' + need)
SAFE = re.compile(r"(?:esc|fmt|pill|vname|mask)\([^()]*(?:\([^()]*\)[^()]*)*\)")
for name, src in (('js/admin-rid.js', js), ('js/admin-rid-dr.js', dr)):
    for ln in src.split('\n'):
        if 'innerHTML' not in ln and "'<" not in ln:
            continue
        rest = SAFE.sub('', ln)
        rest = re.sub(r"\bif \([^)]*\)", '', rest)
        rest = re.sub(r"\(?[a-z]\.[a-z_]+ \?", '', rest)     # a condition is not output
        for m2 in re.finditer(r"\b(r\.rider_name|r\.driver_name|r\.from|r\.to|r\.plate|d\.from|d\.to|d\.cancel_reason|d\.rating_comment|l\.label|a\.msg)\b", rest):
            bad.append(name + ' puts ' + m2.group(1) + ' into HTML without esc(): ' + ln.strip()[:80])

# ---------- the server ----------
for a in ('admin_rides_page', 'admin_ride_extra'):
    if "case '" + a + "'" not in boot:
        bad.append('api/boot.php does not route ' + a)
    if "case '" + a + "'" not in ctl:
        bad.append('controller is missing ' + a)
if 'AdminRidesPageController.php' not in boot:
    bad.append('api/boot.php must require AdminRidesPageController.php')
if ctl.count("'rides.view'") < 2:
    bad.append('both actions need rides.view')
if re.search(r'\b(INSERT|UPDATE|DELETE|REPLACE|ALTER|DROP)\b', lib):
    bad.append('api/lib/admin_rides_page.php must only read')
if re.search(r'commission', lib, re.I):
    bad.append('api/lib/admin_rides_page.php must not return commission')

# ---------- design rules ----------
for name, src in (('js/admin-rid.js', js), ('js/admin-rid-dr.js', dr), ('css/admin-rid.css', css)):
    if re.search(r'[\U0001F300-\U0001FAFF☀-➿]', src):
        bad.append(name + ' has an emoji')
    if re.search(r'gradient|purple|violet', src, re.I):
        bad.append(name + ' has a gradient or purple')
    if re.search(r'text-shadow\s*:\s*[^n;!][^;]*;', src):
        bad.append(name + ' has a glow')
for m3 in re.finditer(r'font(?:-size)?\s*:[^;]*?\b(\d+)px', css):
    if int(m3.group(1)) < 13 and 'var(--fs' not in m3.group(0):
        bad.append('css/admin-rid.css has text under 13px: ' + m3.group(0))

# ---------- the smoke test runs in CI ----------
if 'admin_rides_smoke.py' not in runner:
    bad.append('tests/ci/run_integration.sh must run tests/admin_rides_smoke.py')

if bad:
    print('check_admin_rides: FAILED')
    for b in bad:
        print('  - ' + b)
    sys.exit(1)
print('check_admin_rides: ok')
