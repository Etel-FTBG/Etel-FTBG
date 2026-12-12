#!/usr/bin/env python3
"""Guard for the Service Giver Home screen (STEP 3).
Reads the code only; the real proof is the browser test ui_sghome.js.
Checks: new files exist and are small, Open/Closed switch (one tap) uses toggleSgOnline,
the checklist never shows "0 of 0" and has no emoji, the welcome has no emoji and no gold button,
rating with no reviews is not shown as a score, no gradients/glow in the home css, sw bumped."""
import os, re, sys
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    try:
        return open(os.path.join(root, p), encoding='utf-8').read()
    except OSError:
        return None
bad = []
js, css = rd('js/servicegiver-home.js'), rd('css/servicegiver-home.css')
gl, html, sw = rd('js/servicegiver-golive.js'), rd('servicegiver.html'), rd('sw.js')
for name, t in (('js/servicegiver-home.js', js), ('css/servicegiver-home.css', css)):
    if t is None:
        bad.append(name + ': missing')
    elif len(t.encode('utf-8')) > 30000:
        bad.append(name + ': over 30KB')
if js:
    for s in ("sgh-open", "toggleSgOnline", "role", "switch", "aria-checked", "sgIsOpen", "sgByHours", "sgs-new", "kpi-grid",
              "rating_count", "No reviews yet", "renderRecentOrders", "updateOnlineStatusUI"):
        if s not in js:
            bad.append('home js: missing ' + s)
    if re.search(r'apiCall\s*\(', js):
        bad.append('home js: must not call the server itself')
    if re.search(r'[\U0001F300-\U0001FAFF☀-➿]', js):
        bad.append('home js: emoji')
if css:
    for s in ('min-height: 44px', 'var(--sgf-acc)'):
        if s not in css:
            bad.append('home css: missing ' + s)
    if re.search(r'gradient\(|box-shadow:[^;]*\d+px [^;]*rgba\(212', css):
        bad.append('home css: gradient or glow')
    if re.search(r'font-size:\s*(?:[0-9]|1[0-2])(?:\.\d+)?px', css):
        bad.append('home css: text under 13px')
if gl:
    if re.search(r'[\U0001F300-\U0001FAFF☀-➿✅⬜]', gl):
        bad.append('golive js: emoji')
    if 'btn btn-primary' in gl:
        bad.append('golive js: gold button inside the checklist/welcome (the gold one is "See new orders")')
    if 'rd.total' not in gl or not re.search(r'total\s*(>|<=|===|==|!)', gl):
        bad.append('golive js: must handle total = 0 (never "0 of 0")')
    if 'linear-gradient' in gl:
        bad.append('golive js: gradient')
if html:
    if 'css/servicegiver-home.css?v=' not in html or 'js/servicegiver-home.js?v=' not in html:
        bad.append('servicegiver.html: home css/js not linked with ?v=')
if sw:
    m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
    if not m or int(m.group(1)) < 383:
        bad.append('sw.js: CACHE_NAME must be etel-v383 or newer')
print('check_sg_home: ' + ('FAIL\n  ' + '\n  '.join(bad) if bad else 'ok'))
sys.exit(1 if bad else 0)
