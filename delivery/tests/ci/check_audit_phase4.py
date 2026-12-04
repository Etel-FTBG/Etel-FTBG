#!/usr/bin/env python3
"""Audit Phase 4 (4 Dec 2026): one set of Gas contact details, and the Ride 'package' link goes to the Delivery name.
1. Gas About page: no placeholder phone/e-mail in the script; it reads SITE, which index.php fills from the same admin settings as the header and footer.
2. index.php hands over window.MADEYA_SITE (phone, email, address from $SC, JSON-encoded with the hex flags) BEFORE the script, and the script has a ?v= number.
3. Ride cross-sell link 'Sending a package instead?' points at https://delivery.etel.et/customer (not ../customer.html under the ride name).
4. delivery/sw.js cache name is etel-v325 or higher."""
import os, re, sys
R = os.path.join(os.path.dirname(__file__), '..', '..', '..')
rd = lambda p: open(os.path.join(R, p), encoding='utf-8').read()
bad = []
js = rd('EtelMadeya/assets/js/driver-app-r8.js'); ix = rd('EtelMadeya/index.php')
for ph in ('911-000-000', 'info@etelmadeya.com'):
    if ph in js: bad.append('driver-app-r8.js still holds the placeholder ' + ph)
for must in ('escHtml(SITE.phone)', 'escHtml(SITE.email)', 'escHtml(SITE.address)', 'window.MADEYA_SITE'):
    if must not in js: bad.append('driver-app-r8.js must contain ' + must)
m = re.search(r"window\.MADEYA_SITE=<\?= json_encode\(array\('phone' => \(string\)\$SC\['phone'\], 'email' => \(string\)\$SC\['email'\], 'address' => \(string\)\$SC\['address'\]\), JSON_HEX_TAG \| JSON_HEX_AMP \| JSON_HEX_APOS \| JSON_HEX_QUOT\) \?>;", ix)
if not m: bad.append('index.php must hand over window.MADEYA_SITE from $SC with the JSON_HEX flags')
if m and ix.find('driver-app-r8.js') < m.start(): bad.append('window.MADEYA_SITE must be set BEFORE driver-app-r8.js')
if not re.search(r'driver-app-r8\.js\?v=\d+', ix): bad.append('driver-app-r8.js needs a ?v= number')
if rd('EtelMadeya/includes/config.php').count("define('SITE_PHONE', '+251-467-34-64-41')") != 1: bad.append('config.php default phone changed: update the fallback in driver-app-r8.js too')
if "phone: '+251-467-34-64-41'" not in js: bad.append('the script fallback phone must equal the config.php default')
r = rd('delivery/ride/index.html')
mm = re.search(r'<a href="([^"]+)"[^>]*class="loc-card"[^>]*>\s*<div[^>]*>\U0001F4E6</div>', r)
if not mm or mm.group(1) != 'https://delivery.etel.et/customer': bad.append('the Ride package link must be https://delivery.etel.et/customer, found %s' % (mm.group(1) if mm else None))
v = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", rd('delivery/sw.js'))
if not v or int(v.group(1)) < 325: bad.append('delivery/sw.js cache name must be etel-v325 or higher')
if bad:
    print('FAIL check_audit_phase4:\n - ' + '\n - '.join(bad)); sys.exit(1)
print('ok check_audit_phase4')
