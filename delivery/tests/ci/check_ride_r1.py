#!/usr/bin/env python3
"""Ride app R1 (Phase 2 frame): code guard. The real proof is tests/ui_ride_r1.js (Playwright, run by hand, 678 checks).
Fails on the old code: no ride-frame files, old gold tabs inside the sheet, floating expand button, no offline notice."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('ride/index.html'); css = rd('css/ride-frame.css'); js = rd('js/ride-frame.js'); sw = rd('sw.js'); i18n = rd('js/ride-i18n.js')
need('ride-frame.css' in idx and 'ride-frame.js' in idx, 'ride/index.html must load ride-frame.css and ride-frame.js')
need(idx.index('ride-frame.css') > idx.index('ride-onboarding.css') and idx.index('ride-frame.css') > idx.index('ride-r0.css'), 'ride-frame.css must load after the other ride css')
need('data-chip-in=".ride-header-user"' in idx, 'the city pill must be placed in .ride-header-user')
for k in ('.ride-tabs{position:fixed', '#sos-fab{position:fixed', '#ride-map-expand-btn{display:none', '#r1-offline', '--rf-blue:var(--brand-accent,#1F7BFF)', '--rf-blue:var(--brand-accent,#4D94FF)', 'min-height:44px', 'min(60vh'):
    need(k in css, 'ride-frame.css is missing: ' + k)
need('#C62828' in css, 'SOS must be red #C62828')
need('document.body.appendChild(bar)' in js, 'ride-frame.js must move the tab bar to the page')
for i in ('car', 'signal', 'pin', 'history'):
    need("'%s'" % i in js, 'ride-frame.js: tab icon %s' % i)
need("setAttribute('role', 'status')" in js, 'offline notice must be role=status')
for n, t in (('ride-frame.css', css), ('ride-frame.js', js)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only (use escapes)')
    need(len(t.encode()) < 30000, n + ' too big')
    need(not re.search(r'font-size:\s*(1[0-2](\.\d+)?|[0-9](\.\d+)?)px', t), n + ': nothing under 13px')
    need('onclick=' not in t and '.onclick' not in t, n + ': no inline handlers')
need(not re.search(r'gradient\(|glow|purple', css), 'ride-frame.css: no gradient, glow or purple')
need(not re.search(r'#(F6C22B|D4AF37|E5C76B|B88A10)', css, re.I), 'ride-frame.css: no gold in the frame (gold is for the one main button and money)')
need(not re.search(r'Sora|Syne|JetBrains|Cormorant', css), 'ride-frame.css: Outfit + Noto Sans Ethiopic only')
for f, v in (('ride-frame.css', '?v=2'), ('ride-frame.js', '?v=1'), ('ride-r0.css', '?v=2')):
    need(f + v in idx, 'ride/index.html: %s must be %s' % (f, v))
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 390, 'sw.js CACHE_NAME must be etel-v390 or newer')
if bad:
    print('FAIL check_ride_r1'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_ride_r1')
