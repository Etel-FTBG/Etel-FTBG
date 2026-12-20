"""Customer app C1 (frame): header with Deliver to + cart + menu, five bottom tabs in the right order, the floating buttons and the
footer moved into the menu, the live order strip on top of Home. Static check; the browser test is delivery/tests/ui_customer_c1.js."""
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
js = read('js/customer.js') or ''
for f in ('css/customer-c1.css', 'js/customer-c1.js'):
    t = read(f)
    if t is None:
        bad.append(f + ' is missing')
    elif len(t.encode('utf-8')) > 30000:
        bad.append(f + ' is over 30KB')
# load order: c0 then c1, both last; the script is a file
css = [m.group(1) for m in re.finditer(r'<link rel="stylesheet" href="(css/[^"?]+)', html)]
late = [c for c in css if re.match(r'css/customer-c\d+\.css$', c)]
if late[:2] != ['css/customer-c0.css', 'css/customer-c1.css'] or css[-len(late):] != late:
    bad.append('customer-c1.css must come right after customer-c0.css, and both after every other stylesheet (later customer-cN.css may follow): ' + ','.join(css[-4:]))
if not re.search(r'<script src="js/customer-c1\.js\?v=\d+"', html):
    bad.append('customer.html must load js/customer-c1.js?v=N')
elif html.rfind('customer-c1.js') < html.rfind('customer-c0.js'):
    bad.append('customer-c1.js must load after customer-c0.js')
# header
hd = re.search(r'<header class="app-header">(.*?)</header>', html, re.S)
hd = hd.group(1) if hd else ''
for need, why in (('c1-deliver', 'the Deliver to button'), ('id="c1-addr"', 'the address line'), ('data-act="toggleCart"', 'the cart'),
                  ('id="cart-count"', 'the cart count'), ('data-c1="menu"', 'the menu button')):
    if need not in hd:
        bad.append('header is missing ' + why)
if 'toggleCustomerLanguage' in hd or 'brand-name' in hd:
    bad.append('the header must hold only Deliver to + cart + menu (language and brand moved into the menu)')
if 'id="current-location"' not in html:
    bad.append('keep the #current-location element (customer.js writes to it)')
# tabs
nav = re.search(r'<nav class="bottom-nav">(.*?)</nav>', html, re.S)
order = re.findall(r'<button type="button" class="nav-item[^"]*" data-act="(switchCategory|toggleProfile)"(?: data-args=\'\["(\w+)"\]\')?', nav.group(1)) if nav else []
names = [a[1] if a[0] == 'switchCategory' else 'profile' for a in order]
if names != ['home', 'orders', 'favorites', 'messages', 'profile']:
    bad.append('bottom tabs must be Home, Orders, Favorites, Messages, Profile, got %s' % names)
if nav and 'nav-center' in nav.group(1):
    bad.append('the raised centre tab is gone: five equal tabs')
if "const navMap = ['home','orders','favorites','messages','profile'];" not in js:
    bad.append('switchCategory navMap must follow the new tab order')
# menu
for need in ('id="c1-menu"', 'data-c1="refresh"', 'data-c1="help"', 'data-c1="apps"', 'id="c1-menu-city"', 'data-act="toggleCustomerLanguage"',
             'id="c1-menu-links"', 'data-act="customerToggleTheme"', 'data-c1="profile"'):
    if need not in html:
        bad.append('the menu needs ' + need)
# strip above the search, floating buttons and footer hidden
if not (html.find('id="home-order-tracker"') != -1 and html.find('id="home-order-tracker"') < html.find('class="search-container"')):
    bad.append('the live order strip (#home-order-tracker) must sit above the search bar')
c1 = read('css/customer-c1.css') or ''
for sel in ('#etel-refresh-btn', '#etel-help-fab', '#etel-apps-btn', '.app-footer'):
    if sel not in c1:
        bad.append('customer-c1.css must hide ' + sel)
if 'data-view' not in js or 'body:not([data-view="home"]) #home-order-tracker' not in c1:
    bad.append('the order strip must show only on Home (body data-view)')
sw = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", read('sw.js') or '')
if not sw or int(sw.group(1)) < 426:
    bad.append('sw.js CACHE_NAME must be bumped (etel-v426 or higher)')
if bad:
    print('check_customer_c1 FAILED:')
    for x in bad:
        print(' -', x)
    sys.exit(1)
print('check_customer_c1 ok')
