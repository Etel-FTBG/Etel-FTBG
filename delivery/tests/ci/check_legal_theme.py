#!/usr/bin/env python3
"""Legal pages: light/dark switch and readable text (4 Dec 2026).
privacy.html, terms.html and cookie-policy.html must load the Group light theme (eg-light-r2.css), the shared switch script
(eg-master-theme.js) and eg-legal.css, and hold the toggle button in the top bar AND in the phone menu.
eg-legal.css must lift the legal text and the footer above the dark veil (body::before, z-index 0), put the text on a solid panel,
and give both themes their own colours. The Group page loads eg-legal.css too (its footer links were too dim)."""
import os, re, sys
R = os.path.join(os.path.dirname(__file__), '..', '..', '..')
def rd(p): return open(os.path.join(R, p), encoding='utf-8').read()
bad = []
for page in ('privacy.html', 'terms.html', 'cookie-policy.html'):
    t = rd(page)
    for need in ('EtelGroup/css/eg-light-r2.css', 'EtelGroup/css/eg-legal.css', 'EtelGroup/js/eg-master-theme.js'):
        if need not in t: bad.append('%s does not load %s' % (page, need))
    if len(re.findall(r'data-theme-toggle', t)) != 2: bad.append('%s needs 2 theme buttons (top bar + phone menu), found %d' % (page, len(re.findall(r'data-theme-toggle', t))))
    if 'theme-toggle-mob' not in t: bad.append('%s: no toggle in the phone menu' % page)
if 'EtelGroup/css/eg-legal.css' not in rd('EtelGroup/index.html'): bad.append('EtelGroup/index.html does not load eg-legal.css')
c = rd('EtelGroup/css/eg-legal.css')
if not re.search(r'\.legal-page\s*,\s*footer\s*\{[^}]*position:\s*relative[^}]*z-index:\s*1', c): bad.append('eg-legal.css must lift .legal-page and footer above the dark veil')
if '.legal-wrap{background:' not in c: bad.append('eg-legal.css: the legal text needs a solid panel')
for sel in ('.legal-wrap h1', '.legal-body h2', '.legal-body p', '.legal-toc a', '.footer-link'):
    if 'html[data-theme="light"] ' + sel not in c: bad.append('eg-legal.css: no light colour for %s' % sel)
if bad:
    print('FAIL check_legal_theme:\n - ' + '\n - '.join(bad)); sys.exit(1)
print('ok check_legal_theme')
