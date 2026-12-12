#!/usr/bin/env python3
"""Guard for the Service Giver Settings and Staff & Roles screens (STEP 6). Reads the code only; the real proof is the browser test ui_sgsettings.js.
Checks: Settings says "Settings", no emoji and no gradient in both pages, one gold button on each page (Save Changes, Add Staff), the Account and
safety card comes LAST on Settings, the new js has loading / empty / error with "Try again" / offline, css rules (44px, no gradient/glow,
no text under 13px), files under 30KB, linked with ?v=, sw bumped."""
import os, re, sys
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    try:
        return open(os.path.join(root, p), encoding='utf-8').read()
    except OSError:
        return None
bad = []
html, js, css, sw, i18n = rd('servicegiver.html'), rd('js/servicegiver-settings.js'), rd('css/servicegiver-settings.css'), rd('sw.js'), rd('js/servicegiver-i18n.js') or ''
EMO = re.compile('[\U0001F300-\U0001FAFF☀-➿⬜✅✏⛔]')
if css is None:
    bad.append('css/servicegiver-settings.css: missing')
else:
    if len(css.encode()) > 30000: bad.append('settings css: over 30KB')
    for s in ('min-height: 44px', 'var(--sgf-acc)', '.sgt-state', '.sgt-retry', '.sgt-hero'):
        if s not in css: bad.append('settings css: missing ' + s)
    if re.search(r'gradient\(', css): bad.append('settings css: gradient')
    if re.search(r'box-shadow:[^;]*\d+px [^;]*rgba\(212', css): bad.append('settings css: gold glow')
    if re.search(r'font-size:\s*(?:[0-9]|1[0-2])(?:\.\d+)?px\s*[;!}]', css): bad.append('settings css: text under 13px')
if js is None:
    bad.append('js/servicegiver-settings.js: missing')
else:
    if len(js.encode()) > 30000: bad.append('settings js: over 30KB')
    for s in ('sg_list_roles', 'sg_get_staff', 'Try again', 'navigator.onLine', "state(el, 'load'", "state(el, 'empty'", 'esc('):
        if s not in js: bad.append('settings js: missing ' + s)
    if EMO.search(js): bad.append('settings js: emoji')
if html:
    m = re.search(r'<div id="page-settings".*?</div><!-- /page-settings -->', html, re.S)
    st = m.group(0) if m else ''
    m2 = re.search(r'<div id="page-staff".*?</div><!-- /page-staff -->', html, re.S)
    sf = m2.group(0) if m2 else ''
    if not st or not sf: bad.append('page-settings or page-staff not found')
    for name, seg in (('page-settings', st), ('page-staff', sf)):
        if EMO.search(seg): bad.append(name + ': emoji')
        if 'gradient' in seg: bad.append(name + ': gradient')
        if len(re.findall(r'btn btn-primary', seg)) != 1: bad.append(name + ': exactly ONE btn-primary')
    if st and not re.search(r'btn-primary[^>]*data-act="saveBusinessSettings"', st): bad.append('page-settings: Save Changes must be the gold button')
    if sf and not re.search(r'btn-primary[^>]*data-act="addCashierUI"', sf): bad.append('page-staff: Add Staff must be the gold button')
    if st and st.rfind('sgf-account-card') < st.rfind('sg-papers-card'): bad.append('page-settings: Account and safety card must come last')
    if st and 'Settings &amp; Configuration' in st: bad.append('page-settings: title must be Settings')
    for need in ('css/servicegiver-settings.css?v=', 'js/servicegiver-settings.js?v='):
        if need not in html: bad.append('servicegiver.html: ' + need + ' not linked')
for k in ('sg_p004', 'sg_p024', 'sg_p025', 'sg_p042', 'sg_p047', 'sg_p049', 'sg_p051', 'sg_p056'):
    for m in re.finditer(k + r": '([^']*)'", i18n):
        if EMO.search(m.group(1)): bad.append('servicegiver-i18n.js: ' + k + ' has emoji')
if sw:
    m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
    if not m or int(m.group(1)) < 386: bad.append('sw.js: CACHE_NAME must be etel-v386 or newer')
print('check_sg_settings: ' + ('FAIL\n  ' + '\n  '.join(bad) if bad else 'ok'))
sys.exit(1 if bad else 0)
