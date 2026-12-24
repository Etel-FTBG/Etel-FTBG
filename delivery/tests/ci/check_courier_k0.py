#!/usr/bin/env python3
"""Courier app K0 (Phase 2 live bugs): code guard. The real proof is tests/ui_courier_k0.js (run by hand, Playwright).
Fails on the old code: no courier-k0 files, Sora / Syne / JetBrains / Cormorant in the courier CSS and pages, gradients and text under 13px in the
courier's own CSS, and no rule that lets Accept skip the browser confirm box."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
css, js, sw = rd('css/courier-k0.css'), rd('js/courier-k0.js'), rd('sw.js')
for page in ('courier/index.html', 'courier/courier-index.html'):
    t = rd(page)
    need('courier-k0.css?v=1' in t and 'courier-k0.js?v=2' in t, page + ' must load courier-k0.css and courier-k0.js')
    need(not re.search(r'family=(Sora|Syne|JetBrains|Cormorant)', t), page + ': no Sora / Syne / JetBrains / Cormorant font link')
    need('family=Outfit' in t and 'Noto+Sans+Ethiopic' in t, page + ': must load Outfit and Noto Sans Ethiopic')
for f in ('courier/index.html', 'courier/courier-index.html', 'css/courier-bundle.css', 'css/courier-readable.css'):
    t = rd(f)
    need(not re.search(r"(Sora|Syne|JetBrains Mono|Cormorant)", t), f + ': Sora / Syne / JetBrains Mono / Cormorant must be gone')
    need('gradient(' not in t, f + ': no gradients')
    need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), f + ': nothing under 13px')
    need('@import url(' not in t or 'fonts.googleapis' not in t, f + ': no Google font @import')
need('\\p{Extended_Pictographic}' in js and 'MutationObserver' in js and 'etel-icons.svg' in js, 'courier-k0.js: emoji must become icons as they appear')
need("replace(/js\\/courier-k0\\.js" in js and 'driver-d0' not in js, 'courier-k0.js: the icon sprite path must be built from courier-k0.js (it was copied from driver-d0 and pointed the icons at nothing)')
need('gradient' in js and 'font-size' in js, 'courier-k0.js must flatten gradients and raise small sizes')
need('window.confirm' in js and 'Accept job ' in js, 'courier-k0.js: Accept must not open the browser confirm box')
for n, t in (('courier-k0.css', css), ('courier-k0.js', js)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
    need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), n + ': nothing under 13px')
need(not re.search(r'gradient|glow', css), 'courier-k0.css: no gradient or glow')
need('onclick=' not in js, 'no inline handlers in the new script')
need('courier-bundle.css?v=1.6' in rd('courier/index.html') and 'courier-bundle.css?v=1.6' in rd('courier/courier-index.html'), 'courier-bundle.css must be ?v=1.6 on both pages')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 420, 'sw.js CACHE_NAME must be etel-v420 or newer')
if bad:
    print('FAIL check_courier_k0'); [print(' -', b) for b in bad if b]; sys.exit(1)
print('ok check_courier_k0')
