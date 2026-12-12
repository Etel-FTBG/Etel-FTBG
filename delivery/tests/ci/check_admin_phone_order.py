"""Guards the Admin Orders "New phone order" feature (Phase 2).

Staff book a package for a customer who phoned in. It must:
  - be linked in admin.html after the Orders page (css and js, with ?v) and the service worker cache bumped
  - show the gold "New phone order" button on the Orders page and open a real dialog (role=dialog, aria-modal, Escape, focus back)
  - reuse the customer app's own quote and booking: customer_package_quote in the page, etel_package_create() on the server,
    so the price, the pins and the dispatch rules are the same; the order notes start with the marker [Phone order]
  - on the server: the three actions are routed in boot.php, look-ups need orders.view, booking needs orders.manage,
    Ride-only staff are refused, a phone order is never paid by an online checkout (no chapa), a staff number is refused,
    a refused booking leaves no new empty account behind
  - show the marker in the side drawer (eyebrow "Phone order" and the notes)
  - follow the design rules: no emoji, no purple, no gradient, no glow, nothing under 13px, focus ring, 44px controls; PHP ASCII only,
    files under 30KB, and the smoke test runs in CI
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
js = read('js/admin-ord-po.js')
orders = read('js/admin-ord.js')
drawer = read('js/admin-ord-dr.js')
css = read('css/admin-ord-po.css')
lib = read('api/lib/admin_phone_order.php')
ctl = read('api/controllers/AdminPhoneOrderController.php')
boot = read('api/boot.php')
runner = read('tests/ci/run_integration.sh')

# ---------- size and encoding ----------
for p in ('js/admin-ord-po.js', 'css/admin-ord-po.css', 'api/lib/admin_phone_order.php', 'api/controllers/AdminPhoneOrderController.php'):
    path = os.path.join(root, p)
    if os.path.exists(path) and os.path.getsize(path) > 30 * 1024:
        bad.append(p + ' is over 30KB')
for p in ('api/lib/admin_phone_order.php', 'api/controllers/AdminPhoneOrderController.php'):
    path = os.path.join(root, p)
    if os.path.exists(path) and any(b > 127 for b in open(path, 'rb').read()):
        bad.append(p + ' must be ASCII only')

# ---------- linked, in order, cache bumped ----------
def pos(s):
    return html.find(s)


if pos('css/admin-ord-po.css?v=') < 0 or pos('js/admin-ord-po.js?v=') < 0:
    bad.append('admin.html must link css/admin-ord-po.css and js/admin-ord-po.js (with ?v=)')
if pos('js/admin-ord-po.js?v=') >= 0 and pos('js/admin-ord-po.js?v=') < pos('js/admin-ord.js?v='):
    bad.append('js/admin-ord-po.js must load after js/admin-ord.js')
if pos('css/admin-ord-po.css?v=') >= 0 and pos('css/admin-ord-po.css?v=') < pos('css/admin-ord.css?v='):
    bad.append('css/admin-ord-po.css must load after css/admin-ord.css')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
if not m or int(m.group(1)) < 371:
    bad.append('sw.js CACHE_NAME must be etel-v371 or later (phone order added)')

# ---------- the page ----------
if 'data-phone-order' not in orders or 'New phone order' not in orders or 'ordp-btn main' not in orders:
    bad.append('js/admin-ord.js must draw the gold "New phone order" button (data-phone-order)')
for need in ("'admin_phone_order_options'", "'admin_phone_order_customer'", "'admin_phone_order_create'", "'customer_package_quote'",
             'role="dialog"', 'aria-modal="true"', "'Escape'", 'data-po-close', 'ack_prohibited', 'trSel', 'po-ack',
             'Existing customer', 'New customer: an account will be opened from this number.', 'Book order'):
    if need not in js:
        bad.append('js/admin-ord-po.js is missing: ' + need)
if 'Phone order' not in drawer or 'Notes' not in drawer:
    bad.append('js/admin-ord-dr.js must show "Phone order" and the notes in the drawer')
# every server value that is put into HTML goes through esc() (or fmt() for numbers)
SAFE = re.compile(r"(?:esc|fmt)\([^()]*(?:\([^()]*\)[^()]*)*\)")
for ln in js.split('\n'):
    if 'innerHTML' not in ln and "'<" not in ln:
        continue
    rest = SAFE.sub('', ln)
    rest = re.sub(r"\bif \([^)]*\)", '', rest)          # a condition is not output
    rest = re.sub(r"[A-Za-z.]+ === [A-Za-z.]+", '', rest)   # nor is a comparison
    for m2 in re.finditer(r"\b(a\.msg|c\.name|c\.phone|o\.label|d\.distance_km|d\.eta_min|S\.qmsg|s\.label|d\.order_code)\b", rest):
        if 'textContent' in ln:
            continue
        bad.append('js/admin-ord-po.js puts ' + m2.group(1) + ' into HTML without esc(): ' + ln.strip()[:80])

# ---------- the server ----------
for a in ('admin_phone_order_options', 'admin_phone_order_customer', 'admin_phone_order_create'):
    if "case '" + a + "'" not in boot:
        bad.append('api/boot.php does not route ' + a)
    if "case '" + a + "'" not in ctl:
        bad.append('controller is missing ' + a)
if 'AdminPhoneOrderController.php' not in boot:
    bad.append('api/boot.php must require AdminPhoneOrderController.php')
if ctl.count("'orders.view'") < 2 or "'orders.manage'" not in ctl:
    bad.append('look-ups need orders.view and booking needs orders.manage')
if ctl.count('etel_is_ride_only') < 3:
    bad.append('every phone-order action must refuse Ride-only staff')
for need in ('etel_package_create(', 'etel_po_marker', '[Phone order]', 'etel_phone_lock', 'etel_find_user_by_phone', "unset($pkg['_allow_chapa'])",
             "array('cash', 'telebirr', 'abysinia', 'cbe')", 'staff account', 'DELETE FROM users WHERE id = ?'):
    if need not in lib:
        bad.append('api/lib/admin_phone_order.php is missing: ' + need)
if "'chapa'" in lib.replace("// a phone order", ''):
    bad.append('a phone order must never allow an online (chapa) checkout')

# ---------- design rules ----------
for name, src in (('js/admin-ord-po.js', js), ('css/admin-ord-po.css', css)):
    if re.search(r'[\U0001F300-\U0001FAFF☀-➿]', src):
        bad.append(name + ' has an emoji')
    if re.search(r'gradient|purple|violet|#[0-9a-fA-F]*(?:8B5CF6|7C3AED|A855F7)', src, re.I):
        bad.append(name + ' has a gradient or purple')
    if re.search(r'text-shadow\s*:\s*[^n;!][^;]*;', src) and 'none' not in src:
        bad.append(name + ' has a glow')
for m3 in re.finditer(r'font(?:-size)?\s*:[^;]*?\b(\d+)px', css):
    if int(m3.group(1)) < 13 and 'var(--fs' not in m3.group(0):
        bad.append('css/admin-ord-po.css has text under 13px: ' + m3.group(0))
if 'focus-visible' not in css and '--focus' not in css:
    bad.append('css/admin-ord-po.css needs a visible focus ring')
if 'min-height: 48px' not in css:
    bad.append('css/admin-ord-po.css: inputs must be at least 44px tall')

# ---------- the smoke test runs in CI ----------
if 'admin_phone_order_smoke.py' not in runner:
    bad.append('tests/ci/run_integration.sh must run tests/admin_phone_order_smoke.py')
if not os.path.exists(os.path.join(root, 'tests/admin_phone_order_smoke.py')):
    bad.append('missing tests/admin_phone_order_smoke.py')

if bad:
    print('check_admin_phone_order: FAILED')
    for b in bad:
        print('  - ' + b)
    sys.exit(1)
print('check_admin_phone_order: ok')
