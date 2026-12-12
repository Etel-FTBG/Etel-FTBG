#!/usr/bin/env python3
"""Guard for the Service Giver Menu / My Services screen (STEP 4). Reads the code only;
the real proof is the browser test ui_sgmenu.js.
Checks: one gold main action in the header (Add item), other ways to add are quiet, no emoji in the screen
and in the item form, the availability control is a real switch (role=switch) with the words "Available today",
Delete is written out, the form opens above the phone tab bar, css rules (44px, no gradient/glow, no text under 13px),
files under 30KB, sw bumped."""
import os, re, sys
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    try:
        return open(os.path.join(root, p), encoding='utf-8').read()
    except OSError:
        return None
bad = []
html, scr, css, sw = rd('servicegiver.html'), rd('js/servicegiver-screens.js'), rd('css/servicegiver-menu.css'), rd('sw.js')
EMO = re.compile('[\U0001F300-\U0001FAFF☀-➿⬜✅✏]')
if css is None:
    bad.append('css/servicegiver-menu.css: missing')
else:
    if len(css.encode()) > 30000: bad.append('menu css: over 30KB')
    for s in ('min-height: 44px', 'var(--sgf-acc)', 'z-index: 9300', '#item-modal-overlay', '.sgs-sw'):
        if s not in css: bad.append('menu css: missing ' + s)
    if re.search(r'gradient\(', css): bad.append('menu css: gradient')
    if re.search(r'box-shadow:[^;]*\d+px [^;]*rgba\(212', css): bad.append('menu css: gold glow')
    if re.search(r'font-size:\s*(?:[0-9]|1[0-2])(?:\.\d+)?px\s*[;!}]', css): bad.append('menu css: text under 13px')
if scr:
    for s in ('role="switch"', 'Available today', 'Not available today', 'Delete</button>', 'data-sgm-photo'):
        if s not in scr: bad.append('screens js: missing ' + s)
    if len(scr.encode()) > 30000: bad.append('screens js: over 30KB')
if html:
    m = re.search(r'<div id="page-services".*?<!-- SETTINGS -->', html, re.S)
    seg = m.group(0) if m else ''
    if not seg: bad.append('page-services not found')
    if EMO.search(seg): bad.append('page-services: emoji')
    if len(re.findall(r'btn btn-primary', seg)) != 1: bad.append('page-services: exactly ONE btn-primary (Add item)')
    if 'data-act="openAddItemModal"' in seg and not re.search(r'btn-primary[^>]*data-act="openAddItemModal"|data-act="openAddItemModal"[^>]*btn-primary', seg):
        bad.append('page-services: Add item must be the main (gold) button')
    if '<details' not in seg: bad.append('page-services: import / template must sit in a "More" group')
    m2 = re.search(r'<div id="item-modal-overlay".*?<!-- .{0,3}DECLINE', html, re.S)
    mod = m2.group(0) if m2 else ''
    if not mod: bad.append('item modal not found')
    if EMO.search(mod) or '✕' in mod: bad.append('item modal: emoji or text cross (use the line icon)')
    if 'css/servicegiver-menu.css?v=' not in html: bad.append('servicegiver.html: menu css not linked with ?v=')
if sw:
    m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
    if not m or int(m.group(1)) < 384: bad.append('sw.js: CACHE_NAME must be etel-v384 or newer')
print('check_sg_menu: ' + ('FAIL\n  ' + '\n  '.join(bad) if bad else 'ok'))
sys.exit(1 if bad else 0)
