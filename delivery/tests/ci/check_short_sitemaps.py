#!/usr/bin/env python3
"""Audit Phase 3 (4 Dec 2026): ride / delivery / pay / gas .etel.et each answer with their OWN robots.txt and sitemap.xml.
Runs robots.php and sitemap.php with php for each host name and checks: the sitemap lists only addresses on its own name; every listed
page exists in the repo; robots.txt points at the name's own sitemap and does not block a listed page; other names print the old robots.txt
unchanged; an unknown name gets no sitemap; the doc has the steps, a roll-back and the honest note; the files are ASCII."""
import os, re, subprocess, sys
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
bad = []
def php(script, host):
    code = '$_SERVER["HTTP_HOST"]=$argv[1]; include $argv[2];'
    return subprocess.run(['php', '-r', code, host, os.path.join(R, script)], capture_output=True, text=True, cwd=R).stdout
FILES = {
    'ride.etel.et': {'/': 'delivery/ride/index.html'},
    'delivery.etel.et': {'/customer': 'delivery/customer.html', '/index': 'delivery/index.html', '/install': 'delivery/install.html', '/terms': 'delivery/terms.html', '/privacy': 'delivery/privacy.html'},
    'pay.etel.et': {'/': 'Etel.Pay/wallet/login.html'},
    'gas.etel.et': {'/': 'EtelMadeya/index.php'},
    'sell.etel.et': {'/': 'delivery/sell.html'},
}
for host, pages in FILES.items():
    sm = php('sitemap.php', host); rb = php('robots.php', host)
    locs = re.findall(r'<loc>([^<]+)</loc>', sm)
    if sorted(locs) != sorted('https://%s%s' % (host, p) for p in pages): bad.append('%s: sitemap lists %s' % (host, locs))
    if any(not u.startswith('https://%s/' % host) for u in locs): bad.append('%s: a sitemap may list only its own name' % host)
    for p, f in pages.items():
        if not os.path.exists(os.path.join(R, f)): bad.append('%s: %s -> %s does not exist in the repo' % (host, p, f))
    if 'Sitemap: https://%s/sitemap.xml' % host not in rb: bad.append('%s: robots.txt must name its own sitemap' % host)
    if 'etel.et/sitemap.xml' in rb.replace('https://%s/sitemap.xml' % host, ''): bad.append('%s: robots.txt still names another sitemap' % host)
    dis = re.findall(r'^Disallow: (\S+)', rb, re.M)
    for p in pages:
        if any(p.startswith(d) for d in dis): bad.append('%s: robots.txt blocks the listed page %s' % (host, p))
    if not any('api' in d for d in dis) or not any(d.startswith('/admin') for d in dis): bad.append('%s: robots.txt must keep api and admin out' % host)
    if not rb.startswith('User-agent: *\nAllow: /'): bad.append('%s: robots.txt must start with the allow rule' % host)
# 20 Dec 2026: the staff and app sign-in names are private: robots.txt keeps everything out, and there is no sitemap
for host in ('driver.etel.et', 'staff.etel.et', 'agent.etel.et', 'equb.etel.et', 'admin.etel.et'):
    rb = php('robots.php', host)
    if rb != 'User-agent: *\nDisallow: /\n': bad.append('%s: a private name must say only Disallow: /, got %r' % (host, rb))
    if '<loc>' in php('sitemap.php', host): bad.append('%s: a private name has no sitemap' % host)
base = open(os.path.join(R, 'robots.txt')).read()
for h in ('etel.et', 'ethelmarket.com', 'id.etel.et', ''):
    if php('robots.php', h) != base: bad.append('robots.php must print robots.txt unchanged for %r' % h)
if '<loc>' in php('sitemap.php', 'etel.et') or '<loc>' in php('sitemap.php', 'evil.example'): bad.append('sitemap.php must give nothing for other names')
for f in ('short-hosts.php', 'sitemap.php', 'robots.php'):
    t = open(os.path.join(R, f), 'rb').read()
    if any(b > 127 for b in t): bad.append(f + ' must be ASCII only')
    if len(t) > 30000: bad.append(f + ' is over 30KB')
d = open(os.path.join(R, 'docs/ETET_SITEMAPS.md'), encoding='utf-8').read()
for must in ('RewriteRule ^sitemap\\.xml$ sitemap.php [L]', '(ride|delivery|gas|pay)', 'Roll-back', 'NOT run on Apache or LiteSpeed', '.htaccess.bakN'):
    if must not in d: bad.append('the doc must say: ' + must)
if bad:
    print('FAIL check_short_sitemaps:\n - ' + '\n - '.join(bad)); sys.exit(1)
print('ok check_short_sitemaps')
