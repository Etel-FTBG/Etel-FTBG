"""Guards the new Admin Dashboard (Phase 2, Admin pages, picture 1).

The Dashboard is drawn by js/admin-dash.js with css/admin-dash.css from one READ-ONLY server
action, admin_dashboard (api/lib/admin_dashboard.php), plus admin_system_health. It must:
  - be linked in admin.html after the frame (css and js), with ?v, and the service worker cache bumped
  - show the number cards, "Needs your action" (six lines, each with an Open button),
    "Live now", "System health" and the 14-day chart, with loading, error and offline states
  - keep every old dashboard part (system tests, platform pulse, old stats and charts,
    "needs your attention") folded under "More details", so no action is lost
  - be read only on the server: the library has no INSERT/UPDATE/DELETE or schema change,
    the action needs a signed-in admin and is routed in boot.php, and its smoke test runs in CI
  - follow the design rules: icons from the sprite, no emoji, no purple, no gradient, no glow,
    nothing under 13px, tabular numbers, focus rings, reduced motion; PHP ASCII only, files under 30KB
  - never show the delivery fee percentage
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
js = read('js/admin-dash.js')
css = read('css/admin-dash.css')
lib = read('api/lib/admin_dashboard.php')
ctl = read('api/controllers/AdminDashboardController.php')
boot = read('api/boot.php')
sw = read('sw.js')
runner = read('tests/ci/run_integration.sh')
smoke = read('tests/admin_dashboard_smoke.py')
sprite = read('img/etel-icons.svg')
icons = set(re.findall(r'<symbol id="i-([a-z0-9-]+)"', sprite))

# ---------- linked after the frame, versions ----------
def pos(s):
    i = html.find(s)
    if i < 0:
        bad.append('admin.html does not load ' + s)
    return i


fc, dc = pos('css/admin-frame.css'), pos('css/admin-dash.css?v=')
fj, dj = pos('js/admin-frame.js'), pos('js/admin-dash.js?v=')
if fc >= 0 and dc >= 0 and dc < fc:
    bad.append('css/admin-dash.css must load after css/admin-frame.css')
if fj >= 0 and dj >= 0 and dj < fj:
    bad.append('js/admin-dash.js must load after js/admin-frame.js')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
if not m or int(m.group(1)) < 360:
    bad.append('sw.js CACHE_NAME must be bumped to etel-v360 or later (admin.html changed)')

# ---------- the page ----------
for need in ('Needs your action', 'Live now', 'System health', 'More details', 'Try again', 'You are offline',
             "'admin_dashboard'", "'admin_system_health'", 'aria-busy', 'dsh-on', "'home-attention'"):
    if need not in js:
        bad.append('js/admin-dash.js is missing: ' + need)
for card in ('Trips completed', 'Orders delivered', 'Bookings value', 'Etel earnings', 'Cash to collect',
             'Drivers online', 'Couriers online', 'Average pickup time'):
    if card not in js:
        bad.append('dashboard card missing: ' + card)
for ic in set(re.findall(r"ic\('([a-z0-9-]+)'", js)) | set(re.findall(r"[a-z_]+: '([a-z0-9-]+)'", js.split('var ACT_ICON', 1)[-1].split(';', 1)[0])):
    if icons and ic not in icons:
        bad.append('icon not in img/etel-icons.svg: ' + ic)
if 'etel_ride_debt_limit' not in lib or 'etel_money_balance' not in lib or 'commission_owed' in lib:
    bad.append('driver debt on the dashboard must use the debt limit rule (api/lib/ride_debt.php: Etel money below zero), not commission_owed')
if 'aria-label="Open: ' not in js:
    bad.append('each Open button needs an aria-label naming its line')
# old parts are kept in admin.html (moved under More details at run time, never deleted)
for old in ('id="sys-test-btn"', 'id="sys-test-btn-delivery"', 'id="pp-wrap"', 'id="dash-stats"', 'id="chart-revenue-orders"'):
    if old not in html:
        bad.append('an old dashboard part was removed from admin.html: ' + old)
if 'while (p.firstChild) body.appendChild(p.firstChild)' not in js:
    bad.append('js/admin-dash.js must move the old dashboard parts under More details, not drop them')

# ---------- server: read only, admin only, routed, tested ----------
code = re.sub(r'//[^\n]*|/\*.*?\*/', '', lib, flags=re.S)
for w in ('INSERT', 'UPDATE', 'DELETE', 'REPLACE INTO', 'ALTER', 'CREATE', 'DROP', 'TRUNCATE'):
    if re.search(r'\b' + w + r'\b', code, re.I):
        bad.append('api/lib/admin_dashboard.php must be read only, found: ' + w)
if 'require_admin(' not in ctl:
    bad.append('admin_dashboard must require a signed-in admin')
if "case 'admin_dashboard':" not in boot or 'AdminDashboardController.php' not in boot:
    bad.append('boot.php must route admin_dashboard to controllers/AdminDashboardController.php')
for k in ("'sos'", "'payments'", "'over_limit'", "'documents'", "'late_orders'", "'shops'"):
    if k not in lib:
        bad.append('Needs your action line missing in the library: ' + k)
if 'tests/admin_dashboard_smoke.py' not in runner or 'admin_dashboard' not in smoke:
    bad.append('tests/admin_dashboard_smoke.py must exist and run in tests/ci/run_integration.sh')
for name, src in (('api/lib/admin_dashboard.php', lib), ('api/controllers/AdminDashboardController.php', ctl)):
    if re.search(r'[^\x00-\x7f]', src):
        bad.append(name + ' must be ASCII only')

# ---------- design rules ----------
both = js + '\n' + css
if re.search(r'[\U0001F300-\U0001FAFF☀-➿]', js):
    bad.append('no emoji in js/admin-dash.js')
if re.search(r'purple|violet|#8B5CF6|#7C3AED|#A855F7', both, re.I):
    bad.append('no purple on the dashboard')
if re.search(r'gradient\(', both):
    bad.append('no gradients on the dashboard')
if re.search(r'text-shadow\s*:(?!\s*none)', css):
    bad.append('no text glow on the dashboard')
for px in re.findall(r'font(?:-size)?\s*:[^;]*?(\d+(?:\.\d+)?)px', css):
    if float(px) < 13:
        bad.append('text under 13px in css/admin-dash.css: ' + px + 'px')
for fam in re.findall(r'font-family\s*:\s*([^;]+);', css):
    if 'var(--font' not in fam:
        bad.append('only the brand fonts (var(--font)): ' + fam.strip())
for need in ('tabular-nums', 'prefers-reduced-motion', 'focus-visible'):
    if need not in css:
        bad.append('css/admin-dash.css is missing: ' + need)
if re.search(r'\b5\s*%|five percent', both + lib, re.I):
    bad.append('never show the 5% fee')

# ---------- size ----------
for p in ('js/admin-dash.js', 'css/admin-dash.css', 'api/lib/admin_dashboard.php', 'api/controllers/AdminDashboardController.php'):
    path = os.path.join(root, p)
    if os.path.exists(path) and os.path.getsize(path) > 30 * 1024:
        bad.append(p + ' is over 30KB')

if bad:
    print('check_admin_dash: FAILED')
    for b in bad:
        print('  - ' + b)
    sys.exit(1)
print('check_admin_dash: ok')
