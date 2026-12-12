"""Guards the Service Giver app Orders screen (Phase 2).

js/servicegiver-orders.js + css/servicegiver-p2.css replace how servicegiver.js DRAWS the orders (the Orders page and the dashboard's recent list).
They add no server action: every button still calls the old guarded functions (sgUpdateStatus, openDecline, openSgOrder, sgReprintTicket).
It must:
  - be linked in servicegiver.html after servicegiver.js and servicegiver-i18n.js (css and js, with ?v) and the service worker cache bumped
  - draw the tabs New / Preparing / Ready / On the way / Done, one gold main button per order step, Decline as a quiet danger button, Details
  - never change an order itself: it only calls the old functions through _ea()
  - put every server value through escapeHtml(), no emoji, purple, gradient or glow, nothing under 13px, 44px controls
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


html = read('servicegiver.html')
sw = read('sw.js')
js = read('js/servicegiver-orders.js')
css = re.sub(r'\[style\*="[^"]*"\]', '', read('css/servicegiver-p2.css'))   # attribute selectors that point at old inline styles are not styles

for p in ('js/servicegiver-orders.js', 'css/servicegiver-p2.css'):
    path = os.path.join(root, p)
    if os.path.exists(path) and os.path.getsize(path) > 30 * 1024:
        bad.append(p + ' is over 30KB')


def pos(s):
    return html.find(s)


for need in ('css/servicegiver-p2.css?v=', 'js/servicegiver-orders.js?v='):
    if pos(need) < 0:
        bad.append('servicegiver.html must link ' + need)
if pos('js/servicegiver-orders.js?v=') < pos('js/servicegiver.js?v=') or pos('js/servicegiver-orders.js?v=') < pos('js/servicegiver-i18n.js?v='):
    bad.append('js/servicegiver-orders.js must load after js/servicegiver.js and js/servicegiver-i18n.js')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
if not m or int(m.group(1)) < 377:
    bad.append('sw.js CACHE_NAME must be etel-v377 or later (Service Giver Orders screen added)')

for need in ("'New'", "'Preparing'", "'Ready'", "'On the way'", "'Done'", 'renderAllOrders', 'renderRecentOrders', 'sgUpdateStatus', 'openDecline', 'openSgOrder',
             'sgReprintTicket', '_ea(', 'escapeHtml', 'sgo-main', 'sgo-quiet', 'sgo-danger', "'preparing'", "'accepted'", 'owner-only-btn', 'role="tab"', 'aria-selected', '_sgOrders'):
    if need not in js:
        bad.append('js/servicegiver-orders.js is missing: ' + need)
if re.search(r'apiCall\(|fetch\(|XMLHttpRequest', js):
    bad.append('js/servicegiver-orders.js must not call the server itself: it only draws, the old functions act')
if re.search(r'commission|fee_pct|platform_fee', js, re.I):
    bad.append('js/servicegiver-orders.js must not show commission or fee')
SAFE = re.compile(r"(?:escapeHtml|money|when|_ea|sgT|pill|ic|plain)\([^()]*(?:\([^()]*\)[^()]*)*\)")
for ln in js.split('\n'):
    if 'innerHTML' not in ln and "'<" not in ln:
        continue
    rest = SAFE.sub('', ln)
    rest = re.sub(r"\bif \([^)]*\)", '', rest)
    rest = re.sub(r"\(?[a-z]\.[a-z_]+ \?", '', rest)
    for m2 in re.finditer(r"\b(o\.order_code|o\.notes|o\.package_type|order\.order_code|order\.notes|o\.status|S\.err)\b", rest):
        bad.append('js/servicegiver-orders.js puts ' + m2.group(1) + ' into HTML without escapeHtml(): ' + ln.strip()[:80])

for name, src in (('js/servicegiver-orders.js', js), ('css/servicegiver-p2.css', css)):
    if re.search(r'[\U0001F300-\U0001FAFF☀-➿]', src):
        bad.append(name + ' has an emoji')
    if re.search(r'gradient|purple|violet', src, re.I):
        bad.append(name + ' has a gradient or purple')
    if re.search(r'text-shadow\s*:(?!\s*none)[^;]+;', src):
        bad.append(name + ' has a glow')
for m3 in re.finditer(r'font(?:-size)?\s*:[^;]*?\b(\d+)px', css):
    if int(m3.group(1)) < 13:
        bad.append('css/servicegiver-p2.css has text under 13px: ' + m3.group(0))
if 'min-height: 44px' not in css and 'min-height:44px' not in css:
    bad.append('css/servicegiver-p2.css must give buttons and tabs a 44px height')

if bad:
    print('check_sg_orders: FAILED')
    for b in bad:
        print('  - ' + b)
    sys.exit(1)
print('check_sg_orders: ok')
