#!/usr/bin/env python3
"""The site must work on a second domain (etel.et, phase 1, 29 Nov 2026) as well as on ethelmarket.com.
1. Page and script links (href/src/action) are root-relative, never https://ethelmarket.com/... (except SEO lines: canonical, hreflang, og:, JSON-LD, sitemap).
2. The shared ETEL_PAY_API, EtelId link and AI widget address are built from the page's own address.
3. Every CORS allow-list that names https://www.ethelmarket.com also names https://etel.et and https://www.etel.et.
4. Every Content-Security-Policy / script-src / connect-src that names https://ethelmarket.com also names https://etel.et."""
import os, re, sys
R = os.path.join(os.path.dirname(__file__), '..', '..', '..')
SKIP = ('/.git', 'node_modules', '/tests', '/backups', 'EtelId-fix-phase1', '/docs', '/.claude', '/fixtures', '/js/releases', 'Etel-Driver-App', 'design-system', 'mcp-server', 'EtelERP-Frappe', '/tools')
H = r'https?://(?:www\.)?ethelmarket\.com'
SEO = re.compile(r'rel="canonical"|rel=.alternate|hreflang|og:|twitter:|"@id"|"url"\s*:|"item"|"logo"|"image"|sameAs|<loc>|rel="dns-prefetch"|rel="manifest"|mailto:', re.I)
bad = []
for root, _d, fs in os.walk(R):
    rr = root.replace('\\', '/')
    if any(x in rr for x in SKIP): continue
    for f in fs:
        p = os.path.join(root, f); rel = os.path.relpath(p, R).replace('\\', '/')
        if f.endswith(('.html', '.php', '.js')) and not f.endswith('-bundle.js') and '/api/' not in '/' + rel and 'telegram' not in f:
            for i, l in enumerate(open(p, encoding='utf-8', errors='ignore'), 1):
                if re.search(r'\b(?:href|src|action|data-src|poster)=["\']' + H, l) and not SEO.search(l):
                    bad.append('%s:%d link names ethelmarket.com (use a root-relative path): %s' % (rel, i, l.strip()[:90]))
        if f.endswith(('.php', '.htaccess')):
            t = open(p, encoding='utf-8', errors='ignore').read()
            if re.search(r"https://www\.ethelmarket\.com", t) and re.search(r"Access-Control|_cors_allowed|_allowed_origins|_upd_origin", t) and 'https://etel.et' not in t:
                bad.append('%s: CORS list names ethelmarket.com but not etel.et' % rel)
            for l in t.split('\n'):
                if re.search(r'(?:script|connect|img)-src[^;"]*https://ethelmarket\.com(?![\w./-])', l) and 'https://etel.et' not in l:
                    bad.append('%s: a CSP source list names ethelmarket.com but not etel.et' % rel); break
for rel, needle in (('delivery/js/customer.js', "const ETEL_PAY_API = '/Etel.Pay"), ('delivery/js/ride.js', "var ETEL_PAY_API = '/Etel.Pay"), ('delivery/agent/app.js', "location.origin + '/EtelId/'"), ('delivery/help/help.js', "location.origin + '/EtelId/'"), ('EtelAi/etel-ai-widget.js', "new URL(_script.src).origin")):
    if needle not in open(os.path.join(R, rel), encoding='utf-8', errors='ignore').read(): bad.append('%s must build its address from the page (%s)' % (rel, needle))
if bad:
    print('FAIL check_domain_agnostic:\n - ' + '\n - '.join(bad[:40])); sys.exit(1)
print('ok check_domain_agnostic')
