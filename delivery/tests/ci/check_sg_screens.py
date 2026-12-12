"""Guards the Service Giver app Dashboard tiles, My Services and Settings (Phase 2).

js/servicegiver-screens.js + css/servicegiver-p2.css change how these screens LOOK:
  - Dashboard: flat tiles (no glow, no emoji in the labels), and a "new orders waiting" strip with one gold button that opens Orders on the New tab
  - My Services: search, tabs All / Available / Hidden / Sold out, one card per item (not a table that is cut on a phone); every button still calls the
    old guarded functions (toggleItem, setSoldOut, openEditItemModal, deleteItemFromButton) through _ea()
  - Settings: CSS only: flat cards, 44px fields and buttons, text 13px or more
The new JS never talks to the server itself and puts every server value through escapeHtml() / escUrl().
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
js = read('js/servicegiver-screens.js')
orders = read('js/servicegiver-orders.js')
css = re.sub(r'\[style\*="[^"]*"\]', '', read('css/servicegiver-p2.css'))   # attribute selectors that point at old inline styles are not styles
for p in ('js/servicegiver-screens.js', 'css/servicegiver-p2.css', 'js/servicegiver-orders.js'):
    path = os.path.join(root, p)
    if os.path.exists(path) and os.path.getsize(path) > 30 * 1024:
        bad.append(p + ' is over 30KB')


def pos(s):
    return html.find(s)


if pos('js/servicegiver-screens.js?v=') < 0:
    bad.append('servicegiver.html must link js/servicegiver-screens.js?v=')
if pos('js/servicegiver-screens.js?v=') < pos('js/servicegiver-orders.js?v='):
    bad.append('js/servicegiver-screens.js must load after js/servicegiver-orders.js')
if not re.search(r'servicegiver-p2\.css\?v=([3-9]|\d\d)', html):
    bad.append('servicegiver.html must link css/servicegiver-p2.css with ?v=3 or higher')
if not re.search(r'servicegiver-orders\.js\?v=([2-9]|\d\d)', html):
    bad.append('servicegiver.html must link js/servicegiver-orders.js with ?v=2 or higher (it now shows its tab hook)')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
if not m or int(m.group(1)) < 379:
    bad.append('sw.js CACHE_NAME must be etel-v379 or later')
if 'SgOrders' not in orders or 'showTab' not in orders:
    bad.append('js/servicegiver-orders.js must offer window.SgOrders.showTab() for the dashboard button')

for need in ('renderServices', 'toggleItem', 'setSoldOut', 'openEditItemModal', 'deleteItemFromButton', 'EtelActions.CHECKED', 'EtelActions.EL', '_ea(', 'escapeHtml', 'escUrl',
             "'Available'", "'Hidden'", "'Sold out'", 'role="tab"', 'aria-selected', 'sgs-main', 'SgOrders', 'Extended_Pictographic', 'MutationObserver', 'servicesCache',
             'new orders waiting', 'page-dashboard', 'page-services', 'type="search"'):
    if need not in js:
        bad.append('js/servicegiver-screens.js is missing: ' + need)
if re.search(r'apiCall\(|fetch\(|XMLHttpRequest', js):
    bad.append('js/servicegiver-screens.js must not call the server itself: it only draws, the old functions act')
if re.search(r'commission|fee_pct|platform_fee', js, re.I):
    bad.append('js/servicegiver-screens.js must not show commission or fee')
SAFE = re.compile(r"(?:escapeHtml|escUrl|money|plain|ic|_ea|attr)\([^()]*(?:\([^()]*\)[^()]*)*\)")
for ln in js.split('\n'):
    if 'innerHTML' not in ln and "'<" not in ln:
        continue
    rest = SAFE.sub('', ln)
    rest = re.sub(r"\bif \([^)]*\)", '', rest)
    rest = re.sub(r"\(?[a-z]\.[a-z_]+ \?", '', rest)
    for m2 in re.finditer(r"\b(it\.name|it\.category|it\.quality|it\.portion|it\.menu_section|it\.image_url|it\.id)\b", rest):
        bad.append('js/servicegiver-screens.js puts ' + m2.group(1) + ' into HTML without escaping: ' + ln.strip()[:80])

for tag in ('dashboard', 'services', 'settings'):
    if '/* ==== ' + tag + ' ==== */' not in css:
        bad.append('css/servicegiver-p2.css needs the "' + tag + '" block')
mset = re.search(r'/\* ==== settings ==== \*/(.*?)/\* ==== end settings ==== \*/', css, re.S)
sblk = mset.group(1) if mset else ''
for need in ('#page-settings', 'min-height: 44px', 'font-size: 13px'):
    if need not in sblk:
        bad.append('settings block is missing: ' + need)

for name, src in (('js/servicegiver-screens.js', js), ('css/servicegiver-p2.css', css)):
    if re.search(r'[\U0001F300-\U0001FAFF☀-➿]', src):
        bad.append(name + ' has an emoji')
    if re.search(r'gradient|purple|violet', re.sub(r'\[style\*="[a-z-]*gradient"\]', '', src), re.I):
        bad.append(name + ' has a gradient or purple')
    if re.search(r'text-shadow\s*:(?!\s*none)[^;]+;', src):
        bad.append(name + ' has a glow')
for m3 in re.finditer(r'font(?:-size)?\s*:[^;]*?\b(\d+)px', css):
    if int(m3.group(1)) < 13:
        bad.append('css/servicegiver-p2.css has text under 13px: ' + m3.group(0))

if bad:
    print('check_sg_screens: FAILED')
    for b in bad:
        print('  - ' + b)
    sys.exit(1)
print('check_sg_screens: ok')
