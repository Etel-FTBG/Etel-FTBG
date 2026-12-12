"""Guards the new Admin Orders page with the side drawer (Phase 2, Admin pages, picture 2).

The page is drawn by js/admin-ord.js (list) and js/admin-ord-dr.js (side drawer) with css/admin-ord.css from two READ-ONLY server actions,
admin_orders_page (the list, counts and paging) and admin_order_extra (payment proof and couriers online),
both in api/lib/admin_orders_page.php, plus the old admin_order_detail for the drawer. It must:
  - be linked in admin.html after the frame (css and js), with ?v, and the service worker cache bumped
  - show the status tabs with counts, search, date and payment filters, More filters, Columns, Export CSV,
    the table, paging, and the side drawer (alert, progress, people, money, payment note, footer buttons),
    with loading, empty, error and offline states
  - keep EVERY old order action: assign, take back, next status, force confirm, print, cancel
    (the same server actions as the old board), and keep the old board, confirmations and issue reports
    under "More details" (moved at run time, never deleted)
  - be read only on the server: the library has no INSERT/UPDATE/DELETE or schema change,
    the actions need orders.view, refuse Ride-only staff, are routed in boot.php, and the smoke test runs in CI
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
jsl = read('js/admin-ord.js')
jsd = read('js/admin-ord-dr.js')
js = jsl + '\n' + jsd
css = read('css/admin-ord.css')
lib = read('api/lib/admin_orders_page.php')
ctl = read('api/controllers/AdminOrdersPageController.php')
boot = read('api/boot.php')
sw = read('sw.js')
runner = read('tests/ci/run_integration.sh')
smoke = read('tests/admin_orders_smoke.py')
sprite = read('img/etel-icons.svg')
icons = set(re.findall(r'<symbol id="i-([a-z0-9-]+)"', sprite))

# ---------- linked after the frame, versions ----------
def pos(s):
    i = html.find(s)
    if i < 0:
        bad.append('admin.html does not load ' + s)
    return i


fc, oc = pos('css/admin-frame.css'), pos('css/admin-ord.css?v=')
fj, oj, od = pos('js/admin-frame.js'), pos('js/admin-ord.js?v='), pos('js/admin-ord-dr.js?v=')
if od >= 0 and oj >= 0 and od < oj:
    bad.append('js/admin-ord-dr.js must load after js/admin-ord.js')
if fc >= 0 and oc >= 0 and oc < fc:
    bad.append('css/admin-ord.css must load after css/admin-frame.css')
if fj >= 0 and oj >= 0 and oj < fj:
    bad.append('js/admin-ord.js must load after js/admin-frame.js')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
if not m or int(m.group(1)) < 369:
    bad.append('sw.js CACHE_NAME must be bumped to etel-v369 or later (admin.html changed)')

# ---------- the filter dropdowns follow the language (the walker skips <select>) ----------
for need in ('function trSel', 'ordp-probe', 'trSel(root)'):
    if need not in jsl:
        bad.append('js/admin-ord.js is missing: ' + need + ' (dropdown words must follow the language)')
mv = re.search(r'js/admin-ord\.js\?v=(\d+)', html)
if not mv or int(mv.group(1)) < 2:
    bad.append('admin.html must load js/admin-ord.js?v=2 or later (dropdown language fix)')
if not m or int(m.group(1)) < 370:
    bad.append('sw.js CACHE_NAME must be etel-v370 or later (admin-ord.js changed)')

# ---------- the page ----------
for need in ("'admin_orders_page'", "'admin_order_detail'", "'admin_order_extra'", 'aria-busy', 'ordp-on',
             'Try again', 'You are offline', 'More details', 'More filters', 'Columns', 'Export CSV',
             'Search code, name or phone', 'Last 7 days', 'Payment: any', 'Showing ', 'No orders here',
             'Assign a courier', 'Progress', 'People', 'Money', 'Delivery fee', 'Service fee',
             'Not assigned', 'Payment to confirm', 'no courier yet', "'dialog'", 'aria-label="Close"',
             "'admin:filter'", 'AdminNav'):
    if need not in js:
        bad.append('js/admin-ord.js is missing: ' + need)
for tab in ('All', 'Waiting', 'Assigned', 'On the way', 'Late', 'Delivered', 'Cancelled'):
    if "'" + tab + "'" not in js:
        bad.append('status tab missing: ' + tab)
for col in ('Order', 'Customer', 'Courier', 'Status', 'Payment', 'Total, ETB'):
    if '>' + col not in js:
        bad.append('table column missing: ' + col)
for ic in set(re.findall(r"ic\('([a-z0-9-]+)'", js)):
    if icons and ic not in icons:
        bad.append('icon not in img/etel-icons.svg: ' + ic)
# every old order action still works from the new drawer (same server actions as the old board)
for act in ("'admin_assign_courier'", "'admin_take_back_order'", "'admin_update_order'", "'admin_force_confirm'",
            "'admin_cancel_order'", 'printOrderReceiptUI'):
    if act not in js:
        bad.append('an old order action is gone from the new drawer: ' + act)
if "{ conf_id: cid }" not in jsd:
    bad.append('admin_force_confirm needs conf_id (same as the old board)')
if 'Take back from courier' not in js or 'Force confirm' not in js or 'Print receipt' not in js or 'Cancel order' not in js:
    bad.append('the drawer "more" menu must keep: Take back from courier, Force confirm, Print receipt, Cancel order')
for need in ('.confirm({', 'Escape', 'aria-expanded', 'aria-haspopup'):
    if need not in js:
        bad.append('js/admin-ord.js is missing: ' + need)
# the page never sends a raw server value into HTML without escaping
if re.search(r"innerHTML\s*=\s*[^;]*\+\s*(?:r|d|o|row)\.[a-z_]+\s*[+;]", js):
    bad.append('js/admin-ord.js puts a server value into HTML without esc()')
# old parts are kept in admin.html (moved under More details at run time, never deleted)
for old in ('id="ord-pro"', 'id="conf-cards"', 'id="conf-history-wrap"', 'id="order-issues-wrap"', 'id="orders-tbody"',
            'id="ord-legacy"', 'id="order-filter"'):
    if old not in html:
        bad.append('an old Orders part was removed from admin.html: ' + old)
if 'while (p.firstChild) body.appendChild(p.firstChild)' not in jsl:
    bad.append('js/admin-ord.js must move the old Orders parts under More details, not drop them')
if 'js/admin-orders-pro.js' not in html:
    bad.append('the old board script must still be loaded')

# ---------- server: read only, admin only, routed, tested ----------
code = re.sub(r'//[^\n]*|/\*.*?\*/', '', lib, flags=re.S)
for w in ('INSERT', 'UPDATE', 'DELETE', 'REPLACE INTO', 'ALTER', 'CREATE', 'DROP', 'TRUNCATE'):
    if re.search(r'\b' + w + r'\b', code, re.I):
        bad.append('api/lib/admin_orders_page.php must be read only, found: ' + w)
if ctl.count("require_admin($pdo, 'orders.view')") < 2:
    bad.append('both actions must call require_admin($pdo, \'orders.view\')')
if ctl.count('etel_is_ride_only') < 2:
    bad.append('both actions must refuse Ride-only staff (etel_is_ride_only)')
for a in ('admin_orders_page', 'admin_order_extra'):
    if "case '" + a + "'" not in boot:
        bad.append('boot.php must route ' + a)
if 'AdminOrdersPageController.php' not in boot:
    bad.append('boot.php must load controllers/AdminOrdersPageController.php')
if 'etel_table_columns' not in lib or 'SHOW COLUMNS' in lib:
    bad.append('use etel_table_columns() to check columns, never SHOW COLUMNS')
if 'tests/admin_orders_smoke.py' not in runner or 'admin_orders_page' not in smoke:
    bad.append('tests/admin_orders_smoke.py must exist and run in tests/ci/run_integration.sh')
for name, src in (('api/lib/admin_orders_page.php', lib), ('api/controllers/AdminOrdersPageController.php', ctl)):
    if re.search(r'[^\x00-\x7f]', src):
        bad.append(name + ' must be ASCII only')

# ---------- design rules ----------
both = js + '\n' + css
if re.search(r'[\U0001F300-\U0001FAFF☀-➿]', js):
    bad.append('no emoji in js/admin-ord*.js')
if re.search(r'purple|violet|#8B5CF6|#7C3AED|#A855F7', both, re.I):
    bad.append('no purple on the Orders page')
if re.search(r'gradient\(', both):
    bad.append('no gradients on the Orders page')
if re.search(r'text-shadow\s*:(?!\s*none)', css):
    bad.append('no text glow on the Orders page')
for px in re.findall(r'font(?:-size)?\s*:[^;]*?(\d+(?:\.\d+)?)px', css):
    if float(px) < 13:
        bad.append('text under 13px in css/admin-ord.css: ' + px + 'px')
for fam in re.findall(r'font-family\s*:\s*([^;]+);', css):
    if 'var(--font' not in fam:
        bad.append('only the brand fonts (var(--font)): ' + fam.strip())
for need in ('tabular-nums', 'prefers-reduced-motion', 'focus-visible', 'html body:not(#af)', '@media (max-width'):
    if need not in css:
        bad.append('css/admin-ord.css is missing: ' + need)
if re.search(r'\b5\s*%|five percent', both + lib, re.I):
    bad.append('never show the 5% fee')

# ---------- size ----------
for p in ('js/admin-ord.js', 'js/admin-ord-dr.js', 'css/admin-ord.css', 'api/lib/admin_orders_page.php', 'api/controllers/AdminOrdersPageController.php'):
    path = os.path.join(root, p)
    if os.path.exists(path) and os.path.getsize(path) > 30 * 1024:
        bad.append(p + ' is over 30KB')

if bad:
    print('check_admin_orders: FAILED')
    for b in bad:
        print('  - ' + b)
    sys.exit(1)
print('check_admin_orders: ok')
