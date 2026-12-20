"""Customer app C3 (Shop page): cover + logo, one info line, Popular photo cards, menu rows with photos, category tabs, gold cart bar on top.
Re-styles and re-draws the shop page only: no money, cart or order logic changes. Static check; the browser test is delivery/tests/ui_customer_c3.js."""
import re
import sys

root = __file__.rsplit('/tests/', 1)[0]
def read(p):
    try:
        return open(root + '/' + p, encoding='utf-8').read()
    except OSError:
        return None
bad = []
html = read('customer.html') or ''
js = read('js/customer-c3.js')
css = read('css/customer-c3.css')
for f, t in (('css/customer-c3.css', css), ('js/customer-c3.js', js)):
    if t is None:
        bad.append(f + ' is missing')
    elif len(t.encode('utf-8')) > 30000:
        bad.append(f + ' is over 30KB')
js = js or ''
css = css or ''
sheets = [m.group(1) for m in re.finditer(r'<link rel="stylesheet" href="(css/[^"?]+)', html)]
late = [c for c in sheets if re.match(r'css/customer-c\d+\.css$', c)]
nums = [int(re.search(r'c(\d+)', c).group(1)) for c in late]
if 'css/customer-c3.css' not in late or sheets[-len(late):] != late or nums != sorted(nums):
    bad.append('customer-c3.css must load with the other customer-cN.css, in number order, last: ' + ','.join(sheets[-6:]))
if not re.search(r'<script src="js/customer-c3\.js\?v=\d+"', html):
    bad.append('customer.html must load js/customer-c3.js?v=N')
if 'customer-c3.css?v=' not in html:
    bad.append('customer-c3.css needs ?v=')
for need in ('id="view-shop-detail"', 'id="shop-detail-hero"', 'id="shop-detail-menu-panel"', 'id="shop-menu-chips"', 'id="cart-bar"', 'data-act="closeShopDetail"', 'data-act="switchShopDetailTab"'):
    if need not in html:
        bad.append('keep ' + need)
for need in ('openShopDetail', 'renderShopMenu', 'c3-row', 'c3-pop', 'c3-add', 'openItemDetail', 'addToCart'):
    if need not in js:
        bad.append('customer-c3.js needs ' + need)
for w in ('fetch(', 'apiGet(', 'api(', 'XMLHttpRequest', 'placeOrder', 'handleCheckout', 'cart.push', 'cart ='):
    if w in js:
        bad.append('customer-c3.js must not touch the cart, orders or money: ' + w)
if 'onclick=' in js:
    bad.append('no inline onclick')
if re.search(r'gradient\(', css):
    bad.append('no gradients in customer-c3.css')
if re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', css):
    bad.append('no font size under 13px in customer-c3.css')
for need in ('body.dark-theme', '#view-shop-detail', '.c3-row', '#cart-bar', 'c3-open'):
    if need not in css:
        bad.append('customer-c3.css needs ' + need)
sw = read('sw.js') or ''
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
if not m or int(m.group(1)) < 434:
    bad.append('bump CACHE_NAME in sw.js to etel-v434 or higher')
if bad:
    print('customer C3 problems:')
    for b in bad:
        print(' - ' + b)
    sys.exit(1)
print('customer C3 ok')
