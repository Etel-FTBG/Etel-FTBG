#!/usr/bin/env python3
"""Courier app K7 (Money): code guard. The real proof is tests/ui_courier_k7.js (run by hand, Playwright). No server change.
Fails on the old code: no courier-k7 files, no week card with one bar per day, numbers not from the existing actions, no Fuel log row that opens the real profile panel,
the old cards not restyled, a new server action, rules not limited to phones."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
css, js, sw = rd('css/courier-k7.css'), rd('js/courier-k7.js'), rd('sw.js')
for page in ('courier/index.html', 'courier/courier-index.html'):
    t = rd(page)
    need('courier-k7.css?v=1' in t and 'courier-k7.js?v=1' in t, page + ' must load courier-k7.css and courier-k7.js')
    need(t.index('courier-k6.js') < t.index('courier-k7.js'), page + ': courier-k7 must load after courier-k6')
for s in ("'courier_get_statement'", "'courier_earnings_summary'", 'k7-week', 'k7-bars', 'k7-head', 'k7-fuel', '.profile-btn', "role', 'button'", 'etel_k7_week', 'streak_days', 'tips'):
    need(s in js, 'courier-k7.js: ' + s)
need('fare_total' not in js, 'courier-k7.js: never shows the order total as pay')
need(not re.search(r"apiGet\('(?!courier_get_statement|courier_earnings_summary)", js), 'courier-k7.js may only use the existing courier_get_statement and courier_earnings_summary')
need('confirm(' not in js and 'onclick=' not in js, 'no confirm() and no inline handlers')
need('@media (max-width: 899px)' in css and css.count('html[data-k7]') > 30, 'courier-k7.css: phones only, rules start with html[data-k7]')
for s in ('.earn-card', '#cst-card', '#k7-fuel', '.k7-bars', 'flex-shrink: 0'):
    need(s in css, 'courier-k7.css must style ' + s)
need(not re.search(r'gradient|glow', css), 'courier-k7.css: no gradient or glow')
for n, t in (('courier-k7.css', css), ('courier-k7.js', js)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
    need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), n + ': nothing under 13px')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 450, 'sw.js CACHE_NAME must be etel-v450 or newer')
if bad:
    print('FAIL check_courier_k7'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_courier_k7')
