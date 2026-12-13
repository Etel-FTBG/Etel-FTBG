#!/usr/bin/env python3
"""Guard for the Service Giver polish fixes (small PR after STEP 7). Reads the code only; the real proof is the browser test ui_sgpolish.js.
Checks: "1 new order" has a singular form; the phone top-bar status text wraps (no ellipsis); the side menu follows the page even when
switchPage() is called by code (no event.target); no gold gradient is left in servicegiver-ext.css or on the dashboard cards (::before / ::after);
the Money page has a timeout so it never stays on Loading; the two clock-dependent admin tests use the app's time zone; ?v= and sw cache bumped."""
import os, re, sys
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    try:
        return open(os.path.join(root, p), encoding='utf-8').read()
    except OSError:
        return ''
bad = []
sj, screens, p2, home, ext, money, html, sw = (rd('js/servicegiver.js'), rd('js/servicegiver-screens.js'), rd('css/servicegiver-p2.css'), rd('css/servicegiver-home.css'),
    rd('css/servicegiver-ext.css'), rd('js/servicegiver-money.js'), rd('servicegiver.html'), rd('sw.js'))
if 'event.target.closest' in sj.split('function switchPage')[1].split('closeSidebar')[0]: bad.append('switchPage still reads event.target (breaks when called by code)')
if "setAttribute('aria-current', 'page')" not in sj: bad.append('switchPage: no aria-current on the current menu item')
if 'new order waiting' not in screens or "n === 1" not in screens: bad.append('screens.js: no singular "1 new order waiting"')
m = re.search(r'html body \.user-status \{[^}]*\}', p2)
if not m or 'ellipsis' in m.group(0) or 'nowrap' in m.group(0): bad.append('p2.css: phone status text is still cut (nowrap/ellipsis)')
if 'gradient' in ext: bad.append('servicegiver-ext.css: gradient left')
if '.kpi-card::before' not in home or 'background-image: none' not in home: bad.append('home.css: card ::before/::after gradients not removed')
if 'SGY_TIMEOUT_MS' not in money or 'timed(' not in money: bad.append('money.js: no timeout (a hanging request would stay on Loading)')
for f in ('tests/admin_rides_smoke.py', 'tests/admin_drivers_smoke.py'):
    s = rd(f)
    if 'tz_from_server' not in s or 'SET time_zone' not in s: bad.append(f + ': does not use the app time zone')
if 'tz_from_server' not in rd('tests/etel_test_db.py'): bad.append('etel_test_db.py: tz_from_server missing')
for a in ('js/servicegiver.js?v=5.4', 'js/servicegiver-screens.js?v=2', 'css/servicegiver-p2.css?v=4', 'css/servicegiver-home.css?v=2', 'js/servicegiver-money.js?v=2'):
    if a not in html: bad.append('servicegiver.html: missing ' + a)
import re as _re
_m = _re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
if not _m or int(_m.group(1)) < 388: bad.append('sw.js: CACHE_NAME older than etel-v388')
for f in ('js/servicegiver.js', 'js/servicegiver-money.js', 'js/servicegiver-screens.js', 'css/servicegiver-home.css'):
    if len(rd(f).encode()) > 30000 and f not in ('js/servicegiver.js',): bad.append(f + ': over 30KB')
if bad:
    print('check_sg_polish: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_sg_polish: ok')
