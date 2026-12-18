#!/usr/bin/env python3
"""Admin app colour contrast: code guard. Real proof: tests/ui_admin_contrast.js (browser, every panel, hidden parts, pop-ups, light and dark).
Fails on the old code: pale text on gold buttons, faint file-updater tabs, grey inline text, white-on-purple avatars."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
css = rd('css/admin-contrast.css'); html = rd('admin.html'); sw = rd('sw.js')
need('admin-contrast.css?v=1' in html, 'admin.html must load admin-contrast.css')
need(html.index('admin-contrast.css') > html.index('admin-shp.css'), 'admin-contrast.css must load after the other admin css')
for k in ('.btn-primary', '.upd-tab', '.upd-qbtn', '.ak-av', '_diag_badge', '.payp-note', 'color:#888', 'color:#100b02'):
    need(k in css, 'admin-contrast.css must fix ' + k)
need('dark-theme' in css, 'admin-contrast.css: light fixes are scoped (dark-theme)')
need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', css), 'admin-contrast.css: nothing under 13px')
need(not re.search(r'gradient\(|glow', css), 'admin-contrast.css: flat colours only')
need(all(ord(c) < 128 for c in css) and len(css.encode()) < 30000, 'admin-contrast.css: ASCII, under 30KB')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw); need(m and int(m.group(1)) >= 416, 'sw.js CACHE_NAME must be etel-v416 or higher')
if bad:
    print('check_admin_contrast: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_admin_contrast: OK')
