#!/usr/bin/env python3
"""Courier app K10 (Profile, chat with the customer, goal sheet, fuel form: same look): code guard. The real proof is tests/ui_courier_k10.js (run by hand, Playwright). No server change.
Also guards the K0 icon fix: courier-k0.js built its sprite path from driver-d0.js, so every emoji turned into an icon that pointed at nothing (blank squares).
Fails on the old code: no courier-k10 files, the profile drawer / order chat / goal sheet / fuel form not restyled, the K0 sprite bug, rules not limited to phones."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
css, js, sw, k0 = rd('css/courier-k10.css'), rd('js/courier-k10.js'), rd('sw.js'), rd('js/courier-k0.js')
need("replace(/js\\/courier-k0\\.js" in k0 and 'driver-d0' not in k0, 'courier-k0.js: the icon sprite path must be built from courier-k0.js')
for page in ('courier/index.html', 'courier/courier-index.html'):
    t = rd(page)
    need('courier-k10.css?v=1' in t and 'courier-k10.js?v=1' in t, page + ' must load courier-k10.css and courier-k10.js')
    need('courier-k0.js?v=2' in t, page + ': courier-k0.js must be ?v=2 (the icon fix)')
    need(t.index('courier-k9.js') < t.index('courier-k10.js'), page + ': courier-k10 must load after courier-k9')
for s in ('#cp-profile-panel', '#profile-drop', '#eoc-overlay', '#ch-sheet', '#courier-fuel-bg', '.eoc-form button', '#courier-fuel-submit'):
    need(s in css, 'courier-k10.css must style ' + s)
need('data-k10' in js, 'courier-k10.js switches the look on')
need('@media (max-width: 899px)' in css and css.count('html[data-k10]') > 40, 'courier-k10.css: phones only, rules start with html[data-k10]')
need(not re.search(r'gradient|glow', css), 'courier-k10.css: no gradient or glow')
for n, t in (('courier-k10.css', css), ('courier-k10.js', js)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
    need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), n + ': nothing under 13px')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 454, 'sw.js CACHE_NAME must be etel-v454 or newer')
if bad:
    print('FAIL check_courier_k10'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_courier_k10')
