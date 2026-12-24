#!/usr/bin/env python3
"""Courier app K8 (History + no signal): code guard. The real proof is tests/ui_courier_k8.js (run by hand, Playwright). No server change.
Fails on the old code: no courier-k8 files, History not grouped by day, the order total could show as pay, the offline kit's bar not moved or restyled, rules not limited to phones."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
css, js, sw = rd('css/courier-k8.css'), rd('js/courier-k8.js'), rd('sw.js')
for page in ('courier/index.html', 'courier/courier-index.html'):
    t = rd(page)
    need('courier-k8.css?v=1' in t and 'courier-k8.js?v=1' in t, page + ' must load courier-k8.css and courier-k8.js')
    need(t.index('courier-k7.js') < t.index('courier-k8.js'), page + ': courier-k8 must load after courier-k7')
for s in ('courier_get_my_orders', 'delivery_fee', 'k8-list', 'k8-head', 'k8-slot', 'eof-bar', 'k8-retry', 'Yesterday', 'No completed deliveries yet', 'Could not load your history.'):
    need(s in js, 'courier-k8.js: ' + s)
need('fare_total' not in js, 'courier-k8.js: never shows the order total as pay')
need(not re.search(r"apiGet\('(?!courier_get_my_orders)", js) and "fetch(" not in js, 'courier-k8.js asks nothing new: it copies the list the app already loads')
need('confirm(' not in js and 'onclick=' not in js, 'no confirm() and no inline handlers')
need('@media (max-width: 899px)' in css and css.count('html[data-k8]') > 25, 'courier-k8.css: phones only, rules start with html[data-k8]')
for s in ('#eof-bar', '#k8-slot', '#k8-list', '#history-content[data-k8src]'):
    need(s in css, 'courier-k8.css must style ' + s)
need(not re.search(r'gradient|glow', css), 'courier-k8.css: no gradient or glow')
for n, t in (('courier-k8.css', css), ('courier-k8.js', js)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
    need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), n + ': nothing under 13px')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 451, 'sw.js CACHE_NAME must be etel-v451 or newer')
if bad:
    print('FAIL check_courier_k8'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_courier_k8')
