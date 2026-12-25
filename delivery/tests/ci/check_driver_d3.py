#!/usr/bin/env python3
"""Driver app D3 (Phase 2 New ride request): code guard. The real proof is tests/ui_driver_d3.js (run by hand, Playwright).
Fails on the old code: no driver-request files, the slide-to-accept control still the only way to accept, a fee percent, an emoji."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('driver/index.html'); css = rd('css/driver-request.css'); js = rd('js/driver-request.js'); sw = rd('sw.js')
need('driver-request.css' in idx and 'driver-request.js' in idx, 'driver/index.html must load driver-request.css and driver-request.js')
need(idx.index('driver-request.css') > idx.index('driver-home.css'), 'driver-request.css must load after driver-home.css')
need('driver-request.css?v=4' in idx and 'driver-request.js?v=1' in idx, 'driver/index.html: ?v= of the new files')
need('max-width:899px' not in css and 'min-width:900px' in css, 'driver-request.css: styled at every width, centred on wide screens')
for k in ('New ride', 'To pickup', 'Trip', 'Time', 'You keep', 'Decline', 'Accept'):
    need("'%s'" % k in js, 'driver-request.js: text missing: ' + k)
need('\\u' in js, 'driver-request.js: Amharic draft (as \\u escapes) missing')
for call in ('acceptRide', 'declineRequest', 'driver_get_commission', 'data-expires-at'):
    need(call in js, 'driver-request.js must use ' + call)
need('d3-old' in js and 'd3-old' in css, 'the old card pieces must stay in the page, only hidden (other scripts look for them)')
need('position:sticky' in css, 'Accept and Decline must stay on screen (sticky)')
need('onclick=' not in js and '.onclick' not in js, 'driver-request.js: no inline handlers')
need('%' not in js.replace('%s', ''), 'driver-request.js: no fee percent')
for n, t in (('driver-request.css', css), ('driver-request.js', js)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
    need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), n + ': nothing under 13px')
need(not re.search(r'gradient|glow', css), 'driver-request.css: no gradient or glow')
if bad:
    print('FAIL driver D3:'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok driver D3')
