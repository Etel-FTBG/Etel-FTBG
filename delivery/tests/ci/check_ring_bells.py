#!/usr/bin/env python3
"""Request ringtone #3 "Hawassa Lake Bells" for Driver and Courier (js/etel-ring-bells.js). The real proof is tests/ui_ring_bells.js (Playwright, run by hand).
Fails on the old code: no script, pages do not load it."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
js = rd('js/etel-ring-bells.js')
need(all(ord(ch) < 128 for ch in js), 'etel-ring-bells.js must be ASCII')
need(len(js.encode()) < 30000, 'etel-ring-bells.js too big')
for k in ('_playRingBurst', '_playCourierRingBurst', 'OscillatorNode', 'etel_ring_tone', 'classic', '659'):
    need(k in js, 'etel-ring-bells.js is missing: ' + k)
for pg in ('driver/index.html', 'courier/index.html'):
    h = rd(pg); a = h.find('etel-ring-bells.js?v='); l = h.find('release-loader.js')
    need(a > 0 and l > a, pg + ' must load etel-ring-bells.js before release-loader.js')
# the patch finds the ring sounds by function name: the live release bundles must still carry those names
import glob
for pat, name in (('js/releases/driver/*/driver-bundle.js', '_playRingBurst'), ('js/releases/courier/*/courier-bundle.js', '_playCourierRingBurst')):
    fs = sorted(glob.glob(os.path.join(D, pat)))
    need(fs and any(name in open(f, encoding='utf-8').read() for f in fs), 'a release bundle must still contain ' + name)
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", rd('sw.js'))
need(m and int(m.group(1)) >= 400, 'sw.js CACHE_NAME must be etel-v400 or newer')
if bad:
    print('FAIL check_ring_bells'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_ring_bells')
