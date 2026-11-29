#!/usr/bin/env python3
"""The etel.et master-page package (tools/etet/build_master_site.py) is complete and points to the right places.
1. it builds, and index.html, the legal pages, favicon, robots, sitemap and .htaccess exist;
2. every local file index.html and the legal pages load (css, js, images, the language files) is in the package;
3. no root-relative link to another system is left (they are https://ethelmarket.com/...), the API address is the main site, canonical is etel.et;
4. the main site's boot.php lets the origin etel.et read ONLY the public actions."""
import os, re, sys, tempfile
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
sys.path.insert(0, os.path.join(R, 'tools', 'etet'))
import build_master_site as B
out = os.path.join(tempfile.mkdtemp(), 'site'); B.build(out)
bad = []
for f in ('index.html', 'privacy.html', 'terms.html', 'cookie-policy.html', 'favicon.ico', 'robots.txt', 'sitemap.xml', '.htaccess', 'EtelGroup/site.webmanifest', 'delivery/js/etel-langs.js', 'delivery/i18n/am.js', 'design-system/etel-tokens.css'):
    if not os.path.exists(os.path.join(out, f)): bad.append('missing ' + f)
SYS = r'(?:delivery|EtelId|Etel\.Pay|EtelAi|EtelGebeya|EtelTaxi|etel\.madeya|EtelMadeya|EtelERP)'
for page in ('index.html', 'privacy.html', 'terms.html', 'cookie-policy.html'):
    t = open(os.path.join(out, page), encoding='utf-8').read()
    for m in re.finditer(r'(?:href|src)=["\']([^"\'#]+)["\']', t):
        u = m.group(1)
        if re.match(r'(https?:|mailto:|tel:|data:|javascript:)', u): continue
        local = u.split('?')[0].lstrip('/')
        if local and not os.path.exists(os.path.join(out, local)): bad.append('%s loads %s which is not in the package' % (page, u))
    if re.search(r'''(?:href|src)=["']/%s''' % SYS, t) and not re.search(r'''(?:href|src)=["']/delivery/(?:js/etel-langs\.js)''', t):
        bad.append(page + ': a link to another system is still root-relative')
    for m in re.finditer(r'''(?:href|src)=["'](/%s[^"']*)''' % SYS, t):
        if not m.group(1).startswith(('/delivery/js/etel-langs.js', '/delivery/i18n/')): bad.append('%s: %s should be https://ethelmarket.com%s' % (page, m.group(1), m.group(1)))
    if page == 'index.html':
        if 'rel="canonical" href="https://etel.et/"' not in t: bad.append('index.html: canonical is not https://etel.et/')
        if "window.ETEL_GROUP_API = 'https://ethelmarket.com/EtelGroup/api/boot.php'" not in t: bad.append('index.html: ETEL_GROUP_API is not the main site')
        if "ETEL_GROUP_API = 'EtelGroup/api/boot.php'" in t: bad.append('index.html: an old relative ETEL_GROUP_API is still there')
for f in os.listdir(os.path.join(out, 'EtelGroup', 'js')):
    t = open(os.path.join(out, 'EtelGroup', 'js', f), encoding='utf-8').read()
    if re.search(r'''['"]/%s/''' % SYS, t): bad.append('EtelGroup/js/%s still has a root-relative link to another system' % f)
if "fetch('EtelGroup/php/contact.php'" in open(os.path.join(out, 'EtelGroup/js/main.js'), encoding='utf-8').read(): bad.append('main.js: the contact form posts to a file that is not on etel.et')
boot = open(os.path.join(R, 'EtelGroup/api/boot.php'), encoding='utf-8').read()
for needle in ("'https://etel.et'", "'list_companies'", "'get_site_content'", "'member_count'", "'notify_launch'", 'Not available from this site'):
    if needle not in boot: bad.append('EtelGroup/api/boot.php: missing ' + needle)
if bad:
    print('FAIL check_etet_master_build:\n - ' + '\n - '.join(bad[:30])); sys.exit(1)
print('ok check_etet_master_build (%d files)' % sum(len(f) for _d, _s, f in os.walk(out)))
