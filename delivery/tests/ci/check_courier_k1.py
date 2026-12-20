#!/usr/bin/env python3
"""Courier app K1 (the frame): code guard. The real proof is tests/ui_courier_k1.js (run by hand, Playwright).
Fails on the old code: no courier-frame files, floating buttons not hidden (refresh, help, chats, job-sound chip), no tab bar Jobs / Active / Money /
History / Profile, no menu rows for the old footer and toggles, rules not limited to phones."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
css, js, sw = rd('css/courier-frame.css'), rd('js/courier-frame.js'), rd('sw.js')
for page in ('courier/index.html', 'courier/courier-index.html'):
    t = rd(page)
    need('courier-frame.css?v=1' in t and 'courier-frame.js?v=2' in t, page + ' must load courier-frame.css and courier-frame.js')
    need(t.index('courier-k0.js') < t.index('courier-frame.js'), page + ': courier-frame must load after courier-k0')
for s in ('#etel-refresh-btn', '#etel-help-fab', '#eoc-fab', '#etel-sound-chip', '#cf-footer', '.cmt-bar', '#ect-bar'):
    need(s in css, 'courier-frame.css must hide ' + s)
need('@media (max-width: 899px)' in css, 'courier-frame.css: the frame is for phones only (max-width 899px)')
need(css.count('html[data-k1]') > 20, 'courier-frame.css: rules must start with html[data-k1] so the old page works without the script')
for w in ('Jobs', 'Active', 'Money', 'History', 'Profile'):
    need("'" + w + "'" in js, 'courier-frame.js: tab ' + w)
for sel in ("#cf-footer .action-bar .btn-primary", '#cf-sound', '#cmt-btn', '#courier-map-expand-btn', '#ect-btn', '#dark-theme-toggle', 'a.driver-mode-btn', '#cf-help', 'doLogout', 'EtelOrderChat', 'etel-refresh-btn', '.profile-btn'):
    need(sel in js, 'courier-frame.js: the menu or tabs must press the real ' + sel)
need("role', 'dialog'" in js and 'Escape' in js and "'Tab'" in js, 'courier-frame.js: the menu is a dialog with Escape and a focus trap')
need("setAttribute('role', 'status')" in js and 'offline' in js, 'courier-frame.js: offline notice')
need('etel-icons.svg' in js, 'courier-frame.js: icons come from the sprite')
need("classList.add('active')" in js, "courier-frame.js: the current tab needs the class 'active' (etel-a11y.js removes aria-current from other elements)")
for n, t in (('courier-frame.css', css), ('courier-frame.js', js)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
    need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), n + ': nothing under 13px')
need(not re.search(r'gradient|glow', css), 'courier-frame.css: no gradient or glow')
need('onclick=' not in js and 'confirm(' not in js, 'no inline handlers and no confirm() in the frame script')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 421, 'sw.js CACHE_NAME must be etel-v421 or newer')
if bad:
    print('FAIL check_courier_k1'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_courier_k1')
