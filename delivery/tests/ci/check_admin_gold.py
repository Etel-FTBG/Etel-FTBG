"""Guards the "Admin polish" rules (Phase 2): ONE gold button per admin page, in the top bar.

The real proof is the Playwright run (it counts the gold buttons on every page); this check reads the code so it cannot be undone by accident:
- js/admin-frame.js has the MAIN list (Orders, Rides, Drivers, Shops) and puts a gold copy (#af-page-main) in the top bar that presses the page's own button;
- css/admin-frame.css hides the page's own copy with body[data-af-main];
- the Payments rows have no gold "Confirm" button (the dialog keeps its one), the reference is cut with an ellipsis with a title,
  and a tap on the row opens the dialog that shows the full reference;
- Shops hide two columns when a drawer is open (class c-drx) and css/admin-ord.css hides them and cuts long names;
- the changed files have new ?v= numbers and sw.js is etel-v380 or newer.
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


frame = read('js/admin-frame.js')
fcss = read('css/admin-frame.css')
pay = read('js/admin-pay.js')
paycss = read('css/admin-pay.css')
shp = read('js/admin-shp.js')
ordcss = read('css/admin-ord.css')
html = read('admin.html')
sw = read('sw.js')

# 1. the top bar holds the one gold button
if 'var MAIN = {' not in frame:
    bad.append('js/admin-frame.js: the MAIN list of pages is missing')
for page, sel, label in (('orders', '[data-phone-order]', 'New phone order'), ('rides', '[data-book]', 'Book a ride'),
                         ('ridedrivers', '[data-add]', 'Add driver'), ('servicegivers', '[data-add]', 'Register a business')):
    if not re.search(re.escape(page) + r": \['[^']*" + re.escape(sel) + r"', '" + re.escape(label) + "'", frame):
        bad.append('js/admin-frame.js: MAIN needs %s -> %s (%s)' % (page, label, sel))
    if 'data-af-main="%s"' % page not in fcss:
        bad.append('css/admin-frame.css: the page copy of "%s" must be hidden with body[data-af-main="%s"]' % (label, page))
for need in ("af-page-main", "document.body.setAttribute('data-af-main'", "var first = !m && !QUIET[pg];", "var QUIET = { telebirr: 1 };", "if (b.id === 'af-page-main') return;"):
    if need not in frame:
        bad.append('js/admin-frame.js: missing ' + need)
# curPage must read the page variable first (window.currentPage can be stale)
if not re.search(r"function curPage\(\) \{\s*var page = '';\s*try \{ if \(typeof currentPage", frame):
    bad.append('js/admin-frame.js: curPage() must read the currentPage variable first (window.currentPage is stale)')

# 2. Payments: no gold row button, reference cut, tap on the row
row = re.search(r'function row\(r\) \{(.*?)\n\}', pay, re.S)
row = row.group(1) if row else ''
if 'class="ordp-btn main"' in row:
    bad.append('js/admin-pay.js: the Confirm button in a row must not be gold')
if 'class="payp-refv"' not in row or 'title="' not in row:
    bad.append('js/admin-pay.js: the reference must be in a span.payp-refv with a title')
if '<tr class="' not in row or 'data-pay="' not in row.split("'<td>")[0]:
    bad.append('js/admin-pay.js: the row (tr) must carry data-pay so a tap opens the dialog with the full reference')
if 'text-overflow: ellipsis' not in paycss or '.payp-refv' not in paycss:
    bad.append('css/admin-pay.css: .payp-refv must be cut with text-overflow: ellipsis')
if 'break-all' in paycss:
    bad.append('css/admin-pay.css: the reference must not use word-break: break-all any more')
if '<dt>Reference</dt><dd>' not in pay:
    bad.append('js/admin-pay.js: the dialog must show the full reference')

# 3. columns that step aside with a drawer
if shp.count('c-drx') < 3 or read('js/admin-rid.js').count('c-drx') < 2:
    bad.append('js/admin-shp.js: the 30-day orders and Owner columns need class c-drx (th and td)')
if '.c-drx' not in ordcss or 'text-overflow: ellipsis' not in ordcss:
    bad.append('css/admin-ord.css: with the drawer open .c-drx must be hidden and long names cut with an ellipsis')

# 4. versions
for name, want in (('css/admin-frame.css', 3), ('css/admin-ord.css', 2), ('css/admin-pay.css', 2), ('js/admin-frame.js', 3), ('js/admin-pay.js', 3), ('js/admin-shp.js', 2), ('js/admin-rid.js', 2)):
    m = re.search(re.escape(name) + r'\?v=(\d+)', html)
    if not m or int(m.group(1)) < want:
        bad.append('admin.html: %s needs ?v=%d or higher' % (name, want))
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
if not m or int(m.group(1)) < 380:
    bad.append('sw.js: CACHE_NAME must be etel-v380 or newer')
for name, txt in (('js/admin-frame.js', frame), ('js/admin-pay.js', pay), ('js/admin-shp.js', shp), ('css/admin-frame.css', fcss), ('css/admin-ord.css', ordcss), ('css/admin-pay.css', paycss)):
    if len(txt) > 30 * 1024:
        bad.append(name + ' is over 30KB')

if bad:
    print('check_admin_gold: FAILED')
    for b in bad:
        print('  ' + b)
    sys.exit(1)
print('check_admin_gold: ok')
