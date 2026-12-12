"""Guards the Admin Shops (service givers) page (Phase 2).

The new list (#shpp) sits on top of #panel-servicegivers; the old directory (#sg-pro, js/admin-sg-pro.js) stays under "More details" so Register a
business, the full profile and hand-over keep working. Client only: it reads admin_service_givers_board and admin_service_giver_detail, and acts
through the old guarded actions (verify, suspend, paper review). It must:
  - be linked in admin.html after the Payments page (css and js, with ?v) and the service worker cache bumped
  - draw the five tabs, search, type filter, the gold Register button, the table and the drawer
  - ask before verify / suspend, ask for a reason before sending a paper back
  - put every server value through esc(), show no emoji, purple, gradient or glow, and no text under 13px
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
js = read('js/admin-shp.js')
dr = read('js/admin-shp-dr.js')
css = read('css/admin-shp.css')

for p in ('js/admin-shp.js', 'js/admin-shp-dr.js', 'css/admin-shp.css'):
    path = os.path.join(root, p)
    if os.path.exists(path) and os.path.getsize(path) > 30 * 1024:
        bad.append(p + ' is over 30KB')


def pos(s):
    return html.find(s)


for need in ('css/admin-shp.css?v=', 'js/admin-shp.js?v=', 'js/admin-shp-dr.js?v='):
    if pos(need) < 0:
        bad.append('admin.html must link ' + need)
if pos('js/admin-shp.js?v=') < pos('js/admin-ord.js?v=') or pos('js/admin-shp.js?v=') < pos('js/admin-sg-pro.js'):
    bad.append('js/admin-shp.js must load after js/admin-ord.js and js/admin-sg-pro.js')
if pos('js/admin-shp-dr.js?v=') < pos('js/admin-shp.js?v='):
    bad.append('js/admin-shp-dr.js must load after js/admin-shp.js')
if pos('css/admin-shp.css?v=') < pos('css/admin-ord-po.css?v='):
    bad.append('css/admin-shp.css must load after css/admin-ord.css and css/admin-ord-po.css')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
if not m or int(m.group(1)) < 376:
    bad.append('sw.js CACHE_NAME must be etel-v376 or later (Shops page added)')

for need in ("'Waiting approval'", "'Open now'", "'Closed'", "'Suspended'", 'Register a business', 'EtelSgRegister', 'admin_service_givers_board',
             'shpp-more', 'sg-old', 'trSel', 'Export CSV', 'panel-servicegivers', 'switchPage'):
    if need not in js:
        bad.append('js/admin-shp.js is missing: ' + need)
if 'ordp-btn main' not in js:
    bad.append('"Register a business" must be the gold main button')
for need in ('admin_service_giver_detail', 'admin_verify_service_giver', 'admin_suspend_service_giver', 'admin_sg_doc_review', 'etelOpenServiceGiver',
             'Send back', 'Tell the owner what is wrong', 'confirm', 'Go-live checklist', "'Escape'"):
    if need not in dr:
        bad.append('js/admin-shp-dr.js is missing: ' + need)
if re.search(r'commission|fee_pct|platform_fee', js + dr, re.I):
    bad.append('the Shops page must not show commission or fee')

SAFE = re.compile(r"(?:esc|fmt|pill|mask|initials|ago|hrs)\([^()]*(?:\([^()]*\)[^()]*)*\)")
for name, src in (('js/admin-shp.js', js), ('js/admin-shp-dr.js', dr)):
    for ln in src.split('\n'):
        if 'innerHTML' not in ln and "'<" not in ln:
            continue
        rest = SAFE.sub('', ln)
        rest = re.sub(r"\bif \([^)]*\)", '', rest)
        rest = re.sub(r"\(?(?:!?[a-z]\.[a-z_]+ && )?[a-z]\.[a-z_]+ \?", '', rest)
        for m2 in re.finditer(r"\b(r\.name|r\.phone|r\.business_name|r\.service_giver_code|r\.zone|r\.address|d\.name|d\.business_name|d\.phone|d\.address|d\.zone|"
                              r"s\.name|s\.business_name|s\.address|s\.zone|s\.phone|c\.label|c\.hint|i\.label|i\.hint|t\.label|x\.reject_reason|S\.derr|a\.msg)\b", rest):
            bad.append(name + ' puts ' + m2.group(1) + ' into HTML without esc(): ' + ln.strip()[:80])

for name, src in (('js/admin-shp.js', js), ('js/admin-shp-dr.js', dr), ('css/admin-shp.css', css)):
    if re.search(r'[\U0001F300-\U0001FAFF☀-➿]', src):
        bad.append(name + ' has an emoji')
    if re.search(r'gradient|purple|violet', src, re.I):
        bad.append(name + ' has a gradient or purple')
    if re.search(r'text-shadow\s*:(?!\s*none)[^;]+;', src):
        bad.append(name + ' has a glow')
for m3 in re.finditer(r'font(?:-size)?\s*:[^;]*?\b(\d+)px', css):
    if int(m3.group(1)) < 13 and 'var(--fs' not in m3.group(0):
        bad.append('css/admin-shp.css has text under 13px: ' + m3.group(0))

if bad:
    print('check_admin_shops: FAILED')
    for b in bad:
        print('  - ' + b)
    sys.exit(1)
print('check_admin_shops: ok')
