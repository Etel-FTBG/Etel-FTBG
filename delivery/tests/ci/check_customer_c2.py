"""Customer app C2 (Home): hero card from real shops, round categories, Order again, Popular near you with a real free-delivery tag,
grey loading shapes, the full item list hidden until search. Static check; the browser test is delivery/tests/ui_customer_c2.js."""
import re
import sys

root = __file__.rsplit('/tests/', 1)[0]
repo = root.rsplit('/', 1)[0]
def read(p, base=None):
    try:
        return open((base or root) + '/' + p, encoding='utf-8').read()
    except OSError:
        return None
bad = []
html = read('customer.html') or ''
js = read('js/customer.js') or ''
c2js = read('js/customer-c2.js')
c2css = read('css/customer-c2.css')
for f, t in (('css/customer-c2.css', c2css), ('js/customer-c2.js', c2js)):
    if t is None:
        bad.append(f + ' is missing')
    elif len(t.encode('utf-8')) > 30000:
        bad.append(f + ' is over 30KB')
c2js = c2js or ''
c2css = c2css or ''
css = [m.group(1) for m in re.finditer(r'<link rel="stylesheet" href="(css/[^"?]+)', html)]
late = [c for c in css if re.match(r'css/customer-c\d+\.css$', c)]
if late[:3] != ['css/customer-c0.css', 'css/customer-c1.css', 'css/customer-c2.css'] or css[-len(late):] != late:
    bad.append('customer-c2.css must come after c0 and c1, and all customer-cN.css last (later ones may follow): ' + ','.join(css[-4:]))
if not re.search(r'<script src="js/customer-c2\.js\?v=\d+"', html):
    bad.append('customer.html must load js/customer-c2.js?v=N')
elif html.rfind('customer-c2.js') < html.rfind('customer-c1.js'):
    bad.append('customer-c2.js must load after customer-c1.js')
# the invented promo cards are gone
home = html[html.find('id="view-home"'):html.find('id="view-orders"')]
for w in ('WEEKEND2X', 'promo-track', 'PREMIUM50', 'FREEDEL', 'promo-dots'):
    if w in home:
        bad.append('Home must not hold the hard-coded promo markup: ' + w)
for need in ('id="c2-hero"', 'id="c2-again"', 'id="sg-scroll"', 'id="items-grid"', 'class="svc-grid"'):
    if need not in home:
        bad.append('Home needs ' + need)
if home.find('id="c2-hero"') > home.find('class="svc-grid"'):
    bad.append('the hero card sits above the round categories')
if home.find('id="c2-again"') > home.find('id="sg-scroll"'):
    bad.append('Order again sits above Popular near you')
if home.count('class="skeleton-item"') or 'c2-skel' not in home:
    bad.append('Home must show grey c2-skel shapes while loading, not the old item skeletons')
# words, honest data
if re.search(r'Loading', home):
    bad.append('no Loading text on Home')
for k in ('c2_popular', 'c2_again', 'c2_see_all', 'c2_free_a', 'c2_free_b', 'c2_order_now'):
    if js.count(k + ':') < 2:
        bad.append('i18n key ' + k + ' needs English and Amharic')
for w in ('PREMIUM50', 'FREEDEL', 'WEEKEND', 'Math.random'):
    if w in c2js:
        bad.append('customer-c2.js must not hold an invented promo or random data: ' + w)
if 'customer_get_promos' not in c2js:
    bad.append('the free-delivery tag must come from customer_get_promos')
if 'customer_get_orders' not in c2js or 'reorderOrder' not in c2js:
    bad.append('Order again must use customer_get_orders and the real reorderOrder')
if 'onclick=' in c2js or 'onclick=' in home:
    bad.append('no inline onclick')
if re.search(r'gradient\(', c2css):
    bad.append('no gradients in customer-c2.css')
if re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', c2css):
    bad.append('no font size under 13px in customer-c2.css')
if not re.search(r'font-size:\s*(13|14|16|20|24|32)px', c2css):
    bad.append('customer-c2.css must use the 13/14/16/20/24/32 scale')
for need in ('body.dark-theme', '.c2-skel', '#items-grid'):
    if need not in c2css:
        bad.append('customer-c2.css needs ' + need)
if 'c2-searching' not in c2css or 'c2-searching' not in c2js:
    bad.append('the item list shows only while searching or filtering (c2-searching)')
# server: one read-only action, a test for it
boot = read('api/boot.php') or ''
m = re.search(r"case 'customer_get_promos': \{(.*?)\n    \}", boot, re.S)
if not m:
    bad.append("api/boot.php needs case 'customer_get_promos'")
else:
    body = m.group(1)
    if re.search(r'\b(INSERT|UPDATE|DELETE|ALTER|CREATE|DROP)\b', body):
        bad.append('customer_get_promos must be read-only')
    code_only = re.sub(r'//[^\n]*', '', body).replace('promo_codes', '')
    if re.search(r"'code'|\.code|\bcode\b", code_only):
        bad.append('customer_get_promos must not hand out promo codes')
if 'tests/customer_promos_smoke.py' not in (read('tests/ci/run_integration.sh') or ''):
    bad.append('tests/customer_promos_smoke.py must run in run_integration.sh')
if read('tests/customer_promos_smoke.py') is None:
    bad.append('tests/customer_promos_smoke.py is missing')
# cache and versions
sw = read('sw.js') or ''
if not re.search(r"etel-v(\d+)", sw) or int(re.search(r"etel-v(\d+)", sw).group(1)) < 427:
    bad.append('bump CACHE_NAME in sw.js to etel-v427 or higher')
if 'customer-c2.css?v=' not in html:
    bad.append('customer-c2.css needs ?v=')
if bad:
    print('FAIL customer C2:')
    for b in bad:
        print('  - ' + b)
    sys.exit(1)
print('customer C2 ok')
