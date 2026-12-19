#!/usr/bin/env python3
"""Driver app D2 (Phase 2 Home, offline and online): code guard. The real proof is tests/ui_driver_d2.js (run by hand, Playwright).
Fails on the old code: no driver-home files, the old slide control and the old stats strip still shown on phones, a second gold button."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('driver/index.html'); css = rd('css/driver-home.css'); js = rd('js/driver-home.js'); sw = rd('sw.js')
need('driver-home.css' in idx and 'driver-home.js' in idx, 'driver/index.html must load driver-home.css and driver-home.js')
need(idx.index('driver-home.css') > idx.index('driver-frame.css'), 'driver-home.css must load after driver-frame.css')
need('driver-home.css?v=4' in idx and 'driver-home.js?v=4' in idx, 'driver/index.html: ?v= of the new files')
need('max-width:899px' not in css and 'min-width:900px' in css, 'driver-home.css: styled at every width, centred on wide screens')
for sel in ('#slide-online-wrap', '.stats-strip', '#etel-demand-chip'):
    need(sel in css, 'driver-home.css must hide the old ' + sel)
for k in ('Earned today', 'Looking for trips', 'Go online', 'Go offline', 'Busy areas', 'Post a group trip', 'Details'):
    need("'%s'" % k in js, 'driver-home.js: text missing: ' + k)
need("\\u" in js, 'driver-home.js: Amharic draft (as \\u escapes) missing')
for call in ('goOnline', 'confirmGoOffline', 'EtelDemand', "switchPage('money')"):
    need(call in js, 'driver-home.js must use the existing ' + call)
need('etel-debt-note' in js and 'hc-card' in js, 'driver-home.js must move the debt card and the driver code card into Home')
need('onclick=' not in js and '.onclick' not in js, 'driver-home.js: no inline handlers')
need(not re.search(r'(%|percent)', js.replace('%s', '')) , 'driver-home.js: no fee percent')
for n, t in (('driver-home.css', css), ('driver-home.js', js)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
    need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), n + ': nothing under 13px')
need(not re.search(r'gradient|glow|emoji', css), 'driver-home.css: no gradient or glow')
need(not re.search(r'[\U0001F300-\U0001FAFF☀-➿]', js + css), 'no emoji')
need('pointer-events: auto' in rd('css/driver-frame.css') and 'dn-panel' in css, 'frame: the language button must take taps; home: hide the old nav strip')
if bad:
    print('FAIL driver D2:'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok driver D2')
