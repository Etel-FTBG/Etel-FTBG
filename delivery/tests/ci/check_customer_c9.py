"""Customer app C9 (Send a package): the booking page, the done page with its waybill and the package details on the tracking page get the flat look: one gold button, 44px controls, 48px inputs, nothing under 13px.
Restyles only (CSS), customer-package*.js stay exactly as they are: no cart, price or order logic changes. Static check; the browser test is delivery/tests/ui_customer_c9.js."""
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
js = read('js/customer-c9.js')
css = read('css/customer-c9.css')
for f, t in (('css/customer-c9.css', css), ('js/customer-c9.js', js)):
    if t is None:
        bad.append(f + ' is missing')
    elif len(t.encode('utf-8')) > 30000:
        bad.append(f + ' is over 30KB')
js = js or ''
css = css or ''
sheets = [m.group(1) for m in re.finditer(r'<link rel="stylesheet" href="(css/[^"?]+)', html)]
late = [c for c in sheets if re.match(r'css/customer-c\d+\.css$', c)]
nums = [int(re.search(r'c(\d+)', c).group(1)) for c in late]
if 'css/customer-c9.css' not in late or sheets[-len(late):] != late or nums != sorted(nums):
    bad.append('customer-c9.css must load with the other customer-cN.css, in number order, last: ' + ','.join(sheets[-7:]))
if not re.search(r'<script src="js/customer-c9\.js\?v=\d+"', html):
    bad.append('customer.html must load js/customer-c9.js?v=N')
if 'customer-c9.css?v=' not in html:
    bad.append('customer-c9.css needs ?v=')
for need in ('pkgOpen', 'pkgClose', 'pkgBack', 'c9-open'):
    if need not in js:
        bad.append('customer-c9.js needs ' + need)
for w in ('fetch(', 'apiGet(', 'api(', 'XMLHttpRequest', 'placeOrder', 'handleCheckout', 'cart.push', 'cart =', 'rate_order'):
    if w in js:
        bad.append('customer-c9.js must not touch the cart, orders or money: ' + w)
if 'onclick=' in js:
    bad.append('no inline onclick')
if re.search(r'gradient\(', css):
    bad.append('no gradients in customer-c9.css')
if re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', css):
    bad.append('no font size under 13px in customer-c9.css')
for need in ('body.dark-theme', '#view-package', '.pkg-primary', '.pkg-step', '.pkg-veh', '.pkg-pay', '#track-package-card', '.pkg-pin-d'):
    if need not in css:
        bad.append('customer-c9.css needs ' + need)
# the booking code is not touched in this step: every customer-package*.js file (and customer.js) must equal the merge base
try:
    base = subprocess.run(['git', 'merge-base', 'HEAD', 'origin/main'], cwd=root, capture_output=True, text=True).stdout.strip()
    if base:
        for f in ('js/customer-package.js', 'js/customer-package-contacts.js', 'js/customer-package-history.js', 'js/customer-package-proof.js', 'js/customer-package-waybill.js', 'js/customer.js'):
            old = subprocess.run(['git', 'show', base + ':delivery/' + f], cwd=root, capture_output=True, text=True).stdout
            if old and (read(f) or '') != old:
                bad.append(f + ' must not change in C9 (this step only restyles)')
except OSError:
    pass
sw = read('sw.js') or ''
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
if not m or int(m.group(1)) < 452:
    bad.append('bump CACHE_NAME in sw.js to etel-v452 or higher')
if bad:
    print('customer C9 problems:')
    for b in bad:
        print(' - ' + b)
    sys.exit(1)
print('customer C9 ok')
