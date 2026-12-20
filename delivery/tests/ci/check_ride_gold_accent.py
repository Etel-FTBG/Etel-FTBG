#!/usr/bin/env python3
"""Ride app accent colour = GOLD (Dagi, 20 Dec 2026: "Make Ride gold"). Code guard. Real proof: tests/ui_ride_colors.js (browser, run by hand).
Gold lines and rings #B8860B, gold link/active text #8A6100 (AA), gold tint #FDF3D3; dark mode #F6C22B on #2C2715.
A colour the admin chose (js/etel-colors.js sets html[data-brand-accent]) still wins.
Fails on the old code: no css/ride-accent.css, Ride does not load it, Ride accent is blue."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('ride/index.html'); sw = rd('sw.js')
p = os.path.join(D, 'css/ride-accent.css')
css = rd('css/ride-accent.css') if os.path.exists(p) else ''
need(css, 'css/ride-accent.css must exist')
need('ride-accent.css?v=1' in idx, 'ride/index.html must load css/ride-accent.css?v=1')
if 'ride-accent.css' in idx:
    head = idx[:idx.find('</head>')] if '</head>' in idx else idx
    last = max(m.start() for m in re.finditer(r'href="\.\./css/ride-[^"]+\.css', head))
    need(head.find('ride-accent.css') >= last, 'ride-accent.css must be the LAST ride-*.css in the <head> of ride/index.html')
flat = re.sub(r'\s+', '', css)
# light: only when the admin did not choose an accent colour
for k in ('html:not([data-brand-accent]){', '--brand-accent:#B8860B', '--brand-accent-text:#8A6100', '--brand-accent-soft:#FDF3D3',
          '--rf-blue:var(--brand-accent', '--rf-blueT:var(--brand-accent-text', '--rf-blueSoft:var(--brand-accent-soft'):
    need(k in flat, 'ride-accent.css is missing: ' + k)
# dark
need(re.search(r'html\[data-etel-theme="dark"\]:not\(\[data-brand-accent\]\)\{[^}]*--brand-accent:#F6C22B', flat), 'ride-accent.css: dark mode accent must be #F6C22B')
need(re.search(r'html\[data-etel-theme="dark"\]:not\(\[data-brand-accent\]\)\{[^}]*--brand-accent-text:#F6C22B', flat), 'ride-accent.css: dark mode accent text must be #F6C22B')
need(re.search(r'html\[data-etel-theme="dark"\]:not\(\[data-brand-accent\]\)\{[^}]*--brand-accent-soft:#2C2715', flat), 'ride-accent.css: dark mode tint must be #2C2715')
# the three blue focus glows that do not use a variable
for k in ('.r8-field:focus-within', '.r10-field:focus-within', '.r11-field:focus-within'):
    need(k in flat, 'ride-accent.css must recolour the blue focus glow of ' + k)
need('.loc-row.rpp-btn{color:var(--rf-blueT)' in flat.replace(' ',''), 'ride-accent.css must recolour the blue map-pin button (.rpp-btn)')
need('31,123,255' not in flat and '#1F7BFF' not in css.upper(), 'ride-accent.css must not use blue')
need(not re.search(r'gradient|!important\s*;?\s*!important', css), 'ride-accent.css: no gradients')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 424, 'sw.js CACHE_NAME must be etel-v424 or newer')
try:
    css.encode('ascii')
except UnicodeEncodeError:
    bad.append('ride-accent.css must be ASCII')
if bad:
    print('FAIL check_ride_gold_accent:'); [print(' -', b) for b in bad]; sys.exit(1)
print('OK check_ride_gold_accent')
