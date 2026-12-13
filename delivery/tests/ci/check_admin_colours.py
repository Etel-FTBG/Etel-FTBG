#!/usr/bin/env python3
"""Admin > Branding > Colours (Phase 2, colours C2): code guard. The real proof is tests/ui_admin_colours.js (Playwright, run by hand, 61 checks).
Fails on the old code: no js/admin-colours.js, admin.html does not load it."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
js = rd('js/admin-colours.js'); html = rd('admin.html'); sw = rd('sw.js')
need('src="js/admin-colours.js?v=' in html, 'admin.html must load js/admin-colours.js')
need(html.find('src="js/admin-colours.js') > html.find('src="js/admin-branding-pro.js') > html.find('src="js/admin-kit.js'), 'admin-colours.js must load after admin-kit.js and admin-branding-pro.js')
for a in ('get_brand_colors', 'admin_brand_colors_check', 'admin_brand_colors_save', 'admin_brand_colors_reset'):
    need("'%s'" % a in js, 'admin-colours.js must call ' + a)
for k in ('data-retry', 'Try again', 'Reset to ETEL colours', 'K.confirm', 'role', 'height:44px', '#RRGGBB'):
    need(k in js, 'admin-colours.js is missing: ' + k)
need(all(ord(c) < 128 for c in js), 'admin-colours.js: ASCII only')
need(len(js.encode()) < 30000, 'admin-colours.js too big')
need('onclick=' not in js and '.onclick' not in js, 'no inline handlers')
need(not re.search(r'font-size:\s*(1[0-2](\.\d+)?|[0-9](\.\d+)?)px', js), 'nothing under 13px')
need('innerHTML' in js and js.count('esc(') >= 6, 'server text must go through esc()')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 391, 'sw.js CACHE_NAME must be etel-v391 or newer')
if bad:
    print('FAIL check_admin_colours'); [print(' - ' + b) for b in bad]; sys.exit(1)
print('OK check_admin_colours')
