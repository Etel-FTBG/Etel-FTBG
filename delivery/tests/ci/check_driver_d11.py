#!/usr/bin/env python3
"""Driver D11: the Waiting for approval screen, the vehicle pictures panel and the Please fix your documents banner. Code guard. Real proof: tests/ui_driver_d11.js (browser, mocked API, by hand).
Fails on the old code: inline colours, a gradient, the hourglass emoji, pale gold text, red messages. The behaviour is guarded by check_driver_waiting.py and tests/ui_driver_waiting.js."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
w = rd('js/driver-waiting.js'); fx = rd('js/driver-fix.js'); css = rd('css/driver-waiting.css'); idx = rd('driver/index.html'); sw = rd('sw.js')
need('driver-waiting.css?v=1' in idx, 'driver/index.html must load driver-waiting.css?v=1')
need(idx.index('driver-waiting.css') < idx.index('driver-contrast.css'), 'driver-waiting.css must load before driver-contrast.css')
need('driver-waiting.js?v=3' in idx and 'driver-fix.js?v=3' in idx, 'driver/index.html must load driver-waiting.js?v=3 and driver-fix.js?v=3')
need(idx.index('driver-waiting.js') < idx.index('driver-fix.js'), 'driver-waiting.js must load before driver-fix.js')
for n, t in (('driver-waiting.js', w), ('driver-fix.js', fx)):
    need('style="' not in t and 'cssText' not in t, n + ': no inline styles (the look is in css/driver-waiting.css)')
    need('linear-gradient' not in t and '&#9203;' not in t and not re.search('[\u23f0-\u23ff\u2600-\u27bf\U0001F300-\U0001FAFF]', t), n + ': no gradient and no emoji')
    need(not re.search(r'\bon(click|change|submit)=', t), n + ': no inline handlers')
for k in ('dw-box', 'dw-in', 'dw-b go', 'data-dw="fix"', 'data-dw="again"', 'data-dw="out"', 'alertdialog', 'i-clock'):
    need(k in w, 'driver-waiting.js must have ' + k)
need('hidden data-dwp-file' in w, 'driver-waiting.js: the file fields must be hidden')
need(all(ord(c) < 128 for c in css) and len(css.encode()) < 30000, 'driver-waiting.css: ASCII only and under 30KB')
need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', css), 'driver-waiting.css: nothing under 13px')
need(not re.search(r'gradient|glow', css), 'driver-waiting.css: no gradient or glow')
need('light-mode' in css and '#dw-box' in css and '#dwp' in css and '#dfx' in css, 'driver-waiting.css: light mode and the three pieces')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw); need(m and int(m.group(1)) >= 449, 'sw.js CACHE_NAME must be etel-v449 or higher')
for s in ('Please fix your documents', 'Send pictures', 'Vehicle pictures', 'Fix now'):
    need(s in rd('i18n/om.js'), 'i18n/om.js lacks "%s" (run tools/i18n/build_langs.py)' % s)
if bad:
    print('check_driver_d11: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_driver_d11: OK')
