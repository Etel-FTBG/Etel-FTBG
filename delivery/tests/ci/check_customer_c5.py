"""Customer app C5 (Checkout): one page, sections in the right order, pay-with list, one gold Place order, totals as amounts (never a percent).
No payment, price or limit logic changes. Static check; the browser test is delivery/tests/ui_customer_c5.js."""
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
js = read('js/customer-c5.js')
css = read('css/customer-c5.css')
for f, t in (('css/customer-c5.css', css), ('js/customer-c5.js', js)):
    if t is None:
        bad.append(f + ' is missing')
    elif len(t.encode('utf-8')) > 30000:
        bad.append(f + ' is over 30KB')
js = js or ''
css = css or ''
sheets = [m.group(1) for m in re.finditer(r'<link rel="stylesheet" href="(css/[^"?]+)', html)]
late = [c for c in sheets if re.match(r'css/customer-c\d+\.css$', c)]
nums = [int(re.search(r'c(\d+)', c).group(1)) for c in late]
if 'css/customer-c5.css' not in late or sheets[-len(late):] != late or nums != sorted(nums):
    bad.append('customer-c5.css must load with the other customer-cN.css, in number order, last: ' + ','.join(sheets[-5:]))
if not re.search(r'<script src="js/customer-c5\.js\?v=\d+"', html):
    bad.append('customer.html must load js/customer-c5.js?v=N')
if 'customer-c5.css?v=' not in html:
    bad.append('customer-c5.css needs ?v=')
for need in ('id="cart-overlay"', 'id="cart-items"', 'id="cart-total"', 'id="cart-checkout"', 'class="cart-drawer"', 'data-act="closeCart"'):
    if need not in html:
        bad.append('keep ' + need)
for need in ('renderCartDrawer', 'c5-row', 'c5-radio', 'checkout-btn', 'data-pay'):
    if need not in js:
        bad.append('customer-c5.js needs ' + need)
# nothing about money may be rewritten here
for w in ('fetch(', 'apiGet(', 'api(', 'XMLHttpRequest', 'placeOrder', 'handleCheckout =', 'SERVICE_CHARGE_PCT =', 'getDeliveryFee ='):
    if w in js:
        bad.append('customer-c5.js must not touch money, prices or payments: ' + w)
if 'onclick=' in js:
    bad.append('no inline onclick')
if re.search(r'gradient\(', css):
    bad.append('no gradients in customer-c5.css')
if re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', css):
    bad.append('no font size under 13px in customer-c5.css')
for need in ('body.dark-theme', '#cart-overlay', '#checkout-btn', '.c5-radio'):
    if need not in css:
        bad.append('customer-c5.css needs ' + need)
# customer.js payment and checkout code must be unchanged from the C6 merge base (this step only restyles)
try:
    base = subprocess.run(['git', 'merge-base', 'HEAD', 'origin/main'], cwd=root, capture_output=True, text=True).stdout.strip()
    if base:
        old = subprocess.run(['git', 'show', base + ':delivery/js/customer.js'], cwd=root, capture_output=True, text=True).stdout
        new = read('js/customer.js') or ''
        for fn in ('handleCheckout', 'placeOrder', 'placeOrderThenPay', 'placeOrderThenChapa', 'placeOrderThenBank', 'scheduleOrderFromCart', 'getDeliveryFee', 'applyPromo', 'pointsPlanFor'):
            m = re.search(r'\n(?:async )?function ' + fn + r'\(.*?\n\}\n', old, re.S)
            n = re.search(r'\n(?:async )?function ' + fn + r'\(.*?\n\}\n', new, re.S)
            if m and (not n or m.group(0) != n.group(0)):
                bad.append('customer.js ' + fn + ' changed: C5 must not change money logic')
except Exception:
    pass
sw = read('sw.js') or ''
m = re.search(r"etel-v(\d+)", sw)
if not m or int(m.group(1)) < 432:
    bad.append('bump CACHE_NAME in sw.js to etel-v432 or higher')
if bad:
    print('FAIL customer C5:')
    for b in bad:
        print('  - ' + b)
    sys.exit(1)
print('customer C5 ok')
