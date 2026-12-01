#!/usr/bin/env python3
"""App addresses on etel.et (1 Dec 2026): ride / delivery / pay / gas .etel.et.
1. docs/ETET_SUBDOMAINS.md holds the .htaccess block; every target of it exists in the repo, and each of the four names has exactly one rule.
2. The rules only match the front door (^$) and redirect (302), never rewrite hidden (the Ride app uses ../ links).
3. The wp-config host list in the doc names all four names.
4. etelid_sites_root() treats only id.etel.et as a name of its own; the pass cookie of the Coming Soon gate is set for .etel.et."""
import os, re, sys
R = os.path.join(os.path.dirname(__file__), '..', '..', '..')
rd = lambda p: open(os.path.join(R, p), encoding='utf-8').read()
bad = []
d = rd('docs/ETET_SUBDOMAINS.md')
names = ('ride', 'delivery', 'pay', 'gas')
rules = re.findall(r'RewriteCond %\{HTTP_HOST\} \^(\w+)\\\.etel\\\.et\$ \[NC\]\s*\nRewriteRule (\S+) (\S+) (\[[^\]]*\])', d)
if sorted(r[0] for r in rules) != sorted(names): bad.append('the doc must hold exactly one rule per name %s, found %s' % (names, [r[0] for r in rules]))
for host, pat, target, flags in rules:
    if pat != '^$': bad.append('%s: the rule must match only the front door (^$)' % host)
    if 'R=302' not in flags: bad.append('%s: the rule must be a 302 redirect (a hidden rewrite breaks ../ links)' % host)
    # the live Madeya folder is Etel-Madeya; in the repo it is EtelMadeya
    if not os.path.exists(os.path.join(R, target.lstrip('/').replace('Etel-Madeya', 'EtelMadeya'))): bad.append('%s: the target %s does not exist in the repo' % (host, target))
for n in names:
    if "'%s.etel.et'" % n not in d: bad.append('the wp-config host list must name %s.etel.et' % n)
s = rd('EtelId/etel-id.php')
if "preg_match( '/^id\\.etel\\.et$/i', $host )" not in s: bad.append('etelid_sites_root() must treat only id.etel.et as a name with its own web root')
if "'.etel.et'" not in rd('EtelId/includes/class-etelid-soon.php'): bad.append('the Coming Soon pass cookie must be set for .etel.et')
if 'function etelid_short_app_url(' not in s: bad.append('etelid_short_app_url() is missing (the portal buttons use the short addresses)')
pt = rd('EtelId/templates/portal.php')
for v in ('driver_app_url', 'rider_app_url', 'customer_app_url'):
    if not re.search(r'\$%s\s*= etelid_short_app_url\(' % v, pt): bad.append('portal.php: $%s must go through etelid_short_app_url()' % v)
if bad:
    print('FAIL check_etet_subdomains:\n - ' + '\n - '.join(bad)); sys.exit(1)
print('ok check_etet_subdomains')
