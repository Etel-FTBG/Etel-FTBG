"""Customer app C4 (Item page): big photo, name, price, extras with 44px steppers, sticky footer with quantity stepper and ONE gold Add button.
Re-arranges the item sheet only: no cart, price or order logic changes. Static check; the browser test is delivery/tests/ui_customer_c4.js."""
import re
import subprocess
import sys

root = __file__.rsplit('/tests/', 1)[0]
def read(p):
    try:
        return open(root + '/' + p, encoding='utf-8').read()
    except OSError:
        return None
bad = []
html = read('customer.html') or ''
js = read('js/customer-c4.js')
css = read('css/customer-c4.css')
for f, t in (('css/customer-c4.css', css), ('js/customer-c4.js', js)):
    if t is None:
        bad.append(f + ' is missing')
    elif len(t.encode('utf-8')) > 30000:
        bad.append(f + ' is over 30KB')
js = js or ''
css = css or ''
sheets = [m.group(1) for m in re.finditer(r'<link rel="stylesheet" href="(css/[^"?]+)', html)]
late = [c for c in sheets if re.match(r'css/customer-c\d+\.css$', c)]
nums = [int(re.search(r'c(\d+)', c).group(1)) for c in late]
if 'css/customer-c4.css' not in late or sheets[-len(late):] != late or nums != sorted(nums):
    bad.append('customer-c4.css must load with the other customer-cN.css, in number order, last: ' + ','.join(sheets[-7:]))
if not re.search(r'<script src="js/customer-c4\.js\?v=\d+"', html):
    bad.append('customer.html must load js/customer-c4.js?v=N')
if 'customer-c4.css?v=' not in html:
    bad.append('customer-c4.css needs ?v=')
for need in ('openItemDetail', 'c4-add', 'c4-foot', 'c4-extra', 'detailAddToCart', 'detailExtraChange', '_detailQtyChange', 'closeItemDetail'):
    if need not in js:
        bad.append('customer-c4.js needs ' + need)
for w in ('fetch(', 'apiGet(', 'api(', 'XMLHttpRequest', 'placeOrder', 'handleCheckout', 'cart.push', 'cart =', 'addToCart('):
    if w in js:
        bad.append('customer-c4.js must not touch the cart, orders or money: ' + w)
if 'onclick=' in js:
    bad.append('no inline onclick')
if re.search(r'gradient\(', css):
    bad.append('no gradients in customer-c4.css')
if re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', css):
    bad.append('no font size under 13px in customer-c4.css')
for need in ('body.dark-theme', '#item-detail-overlay', '.c4-add', '.c4-foot'):
    if need not in css:
        bad.append('customer-c4.css needs ' + need)
# the cart code in customer.js must stay as it was at the merge base (this step only re-arranges the sheet)
try:
    base = subprocess.run(['git', 'merge-base', 'HEAD', 'origin/main'], cwd=root, capture_output=True, text=True).stdout.strip()
    if base:
        old = subprocess.run(['git', 'show', base + ':delivery/js/customer.js'], cwd=root, capture_output=True, text=True).stdout
        new = read('js/customer.js') or ''
        for fn in ('addToCart', 'addToCartWithQty', 'detailAddToCart', '_detailUnitPrice', '_detailChosenExtras', 'handleCheckout', 'getDeliveryFee'):
            m = re.search(r'\n(?:async )?function ' + fn + r'\(.*?\n\}\n', old, re.S)
            n = re.search(r'\n(?:async )?function ' + fn + r'\(.*?\n\}\n', new, re.S)
            if m and (not n or m.group(0) != n.group(0)):
                bad.append('customer.js ' + fn + ' must not change in C4')
except OSError:
    pass
sw = read('sw.js') or ''
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
if not m or int(m.group(1)) < 435:
    bad.append('bump CACHE_NAME in sw.js to etel-v435 or higher')
if bad:
    print('customer C4 problems:')
    for b in bad:
        print(' - ' + b)
    sys.exit(1)
print('customer C4 ok')
