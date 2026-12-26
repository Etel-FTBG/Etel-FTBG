#!/usr/bin/env python3
"""Courier app K5 (to the customer, package PIN, Delivered): code guard. The real proof is tests/ui_courier_k5.js (run by hand, Playwright).
Fails on the old code: no courier-k5 files, the gold button does not press the real Show Delivery QR button, Ask the customer does not press the real
Request Customer Confirmation, the Delivered pay could be the order total, the PIN and Delivered screens are not restyled, rules not limited to phones."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
css, js, sw = rd('css/courier-k5.css'), rd('js/courier-k5.js'), rd('sw.js')
for page in ('courier/index.html', 'courier/courier-index.html'):
    t = rd(page)
    need('courier-k5.css?v=2' in t and 'courier-k5.js?v=4' in t, page + ' must load courier-k5.css and courier-k5.js')
    need(t.index('courier-k4.js') < t.index('courier-k5.js'), page + ': courier-k5 must load after courier-k4')
for s in ('button[onclick^="showOrderQR("]', 'button[onclick^="requestDeliveryConfirmation("]', '.nav-btn-customer', 'EtelOrderChat', '_activeOrders', 'pkg-pin-overlay', 'pkg-done-overlay', 'pkg-done-ok', 'showToast'):
    need(s in js, 'courier-k5.js: must use the real ' + s)
for s in ('k5-head', 'k5-gold', 'k5-cash', 'k5-done', 'k5-steps', 'tel:'):
    need(s in js, 'courier-k5.js: ' + s)
need('courier_tip' in js and 'payRows' in js and 'finalOrder' in js, 'courier-k5.js: the Delivered screens show delivery pay, the tip (only when there is one) and what you earned, and refresh from the delivered list')
need('fare_total' in js and 'delivery_fee' in js, 'courier-k5.js: cash to collect is fare_total, pay is delivery_fee')
need(re.search(r"shopDone\(o\)", js) and "esc(money(p.total))" in js and "o.delivery_fee" in js, 'courier-k5.js: the Delivered screen total is the delivery pay plus tip (delivery_fee), never the order total')
need("'role', 'dialog'" in js and 'Escape' in js, 'courier-k5.js: Delivered is a dialog with Escape')
need('etel-icons.svg' in js, 'courier-k5.js: icons come from the sprite')
need('confirm(' not in js and 'onclick=' not in js, 'no confirm() and no inline handlers in the script')
need('@media (max-width: 899px)' in css, 'courier-k5.css: phones only')
need(css.count('html[data-k5]') > 40, 'courier-k5.css: rules start with html[data-k5]')
need(not re.search(r'gradient|glow', css), 'courier-k5.css: no gradient or glow')
for s in ('#pkg-pin-overlay', '#pkg-done-overlay', '.pk7-pin', '#k5-done'):
    need(s in css, 'courier-k5.css must style ' + s)
for n, t in (('courier-k5.css', css), ('courier-k5.js', js)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
    need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), n + ': nothing under 13px')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 438, 'sw.js CACHE_NAME must be etel-v438 or newer')
if bad:
    print('FAIL check_courier_k5'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_courier_k5')
