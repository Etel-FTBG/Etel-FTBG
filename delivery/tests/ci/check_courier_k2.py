#!/usr/bin/env python3
"""Courier app K2 (Home + Jobs): code guard. The real proof is tests/ui_courier_k2.js (run by hand, Playwright).
Fails on the old code: no courier-k2 files, no Home block, no jobs head or filter chips, job rows show the order total instead of the delivery fee,
no existing API used for the numbers, rules not limited to phones."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
css, js, sw = rd('css/courier-k2.css'), rd('js/courier-k2.js'), rd('sw.js')
for page in ('courier/index.html', 'courier/courier-index.html'):
    t = rd(page)
    need('courier-k2.css?v=2' in t and 'courier-k2.js?v=2' in t, page + ' must load courier-k2.css and courier-k2.js')
    need(t.index('courier-frame.js') < t.index('courier-k2.js'), page + ': courier-k2 must load after courier-frame')
for s in ('k2-home', 'k2-go', 'k2-goal', 'k2-bar', 'k2-head', 'k2-chips', 'k2-refresh', 'k2-err', 'k2-retry'):
    need(s in js, 'courier-k2.js: ' + s)
for a in ('courier_earnings_summary', 'courier_get_kpi_summary', 'courierGoOnline', 'loadAvailableJobs', 'renderJobs'):
    need(a in js, 'courier-k2.js must use the existing ' + a)
need('delivery_fee' in js and 'fare_total' not in js, 'courier-k2.js: job rows show the delivery fee only, never the order total')
need("confirm(" not in js and 'onclick=' not in js, 'no confirm() and no inline handlers')
need('@media (max-width:899px)' in css.replace(' ', '') or '@media(max-width:899px)' in css.replace(' ', ''), 'courier-k2.css: phones only')
need(css.count('html[data-k2]') > 15, 'courier-k2.css: rules start with html[data-k2]')
need(not re.search(r'gradient|glow', css), 'courier-k2.css: no gradient or glow')
for n, t in (('courier-k2.css', css), ('courier-k2.js', js)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
    need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), n + ': nothing under 13px')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 422, 'sw.js CACHE_NAME must be etel-v422 or newer')
if bad:
    print('FAIL check_courier_k2'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_courier_k2')
