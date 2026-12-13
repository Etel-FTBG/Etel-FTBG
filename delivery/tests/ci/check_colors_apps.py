#!/usr/bin/env python3
"""Brand colours C4: every app page loads the shared colour script first. The real proof is tests/ui_colors_apps.js (Playwright, run by hand).
Fails on the old code: the app pages do not load js/etel-colors.js, and the script does not follow the dark mode of html or body."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
PAGES = (('admin.html', 'js/'), ('customer.html', 'js/'), ('servicegiver.html', 'js/'), ('driver/index.html', '../js/'), ('courier/index.html', '../js/'), ('ride/index.html', '../js/'))
for p, pre in PAGES:
    h = rd(p); tag = 'src="%setel-colors.js?v=2"' % pre
    need(tag in h, p + ': must load ' + tag)
    i = h.find(tag); css = [m.start() for m in re.finditer(r'<link[^>]+rel="stylesheet"', h)]
    need(i > 0 and (not css or i < css[0]), p + ': etel-colors.js must load before the first stylesheet (no flash of the old colour)')
    need(h.count('etel-colors.js') == 1, p + ': load it once')
js = rd('js/etel-colors.js')
for k in ('data-brand-mode', 'MutationObserver', 'dark-theme', "'data-theme'", "'data-etel-theme'", 'html[data-brand-mode="light"]', 'html[data-brand-mode="dark"]'):
    need(k in js, 'etel-colors.js is missing: ' + k)
need(':not(.dark-theme)' not in js, 'etel-colors.js: light colours must follow data-brand-mode, not html:not(...) (body.dark-theme would leak)')
sw = rd('sw.js'); m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 393, 'sw.js CACHE_NAME must be etel-v393 or newer')
if bad:
    print('FAIL check_colors_apps'); [print(' - ' + b) for b in bad]; sys.exit(1)
print('OK check_colors_apps')
