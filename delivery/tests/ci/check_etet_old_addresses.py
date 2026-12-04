#!/usr/bin/env python3
"""Old ethelmarket.com app front addresses -> the new names (docs/ETET_OLD_ADDRESSES.md, 3 Dec 2026).
Each app .htaccess must hold the 5-line block: ethelmarket.com host only, GET/HEAD only, Sec-Fetch-Dest document only,
no ?source=pwa, a 302 (never 301), and only the front address (^$ or ^ride/?$) to one of the four new names.
The doc must name what is never redirected, the roll-back, and say honestly that it was not run on LiteSpeed."""
import os, re, sys
R = os.path.join(os.path.dirname(__file__), '..', '..', '..')
want = {
    'delivery/.htaccess': [(r'^ride/?$', 'ride.etel.et'), (r'^$', 'delivery.etel.et')],
    'Etel.Pay/.htaccess': [(r'^$', 'pay.etel.et')],
    'Etel.Pay/wallet/.htaccess': [(r'^$', 'pay.etel.et')],
    'EtelMadeya/.htaccess': [(r'^$', 'gas.etel.et')],
}
conds = [r'RewriteCond %{HTTP_HOST} ^(www\.)?ethelmarket\.com$ [NC]',
         r'RewriteCond %{REQUEST_METHOD} ^(GET|HEAD)$',
         r'RewriteCond %{HTTP:Sec-Fetch-Dest} ^document$',
         r'RewriteCond %{QUERY_STRING} !(^|&)source=pwa(&|$)']
bad = []
for path, rules in want.items():
    t = open(os.path.join(R, path), encoding='utf-8').read()
    got = re.findall(r'((?:RewriteCond [^\n]*\n){4})RewriteRule (\S+) https://([a-z.]+)/ \[R=302,L\]\n', t)
    # only the blocks that belong to this feature
    got = [(c, p, h) for c, p, h in got if 'ethelmarket' in c]
    if len(got) != len(rules): bad.append('%s: expected %d old-address rules, found %d' % (path, len(rules), len(got))); continue
    for (c, p, h), (ep, eh) in zip(got, rules):
        if c.strip().split('\n') != conds: bad.append('%s: the 4 conditions must be exactly the tested ones' % path)
        if (p, h) != (ep, eh): bad.append('%s: expected %s -> %s, found %s -> %s' % (path, ep, eh, p, h))
    if re.search(r'ethelmarket[^\n]*\n(?:RewriteCond[^\n]*\n)*RewriteRule [^\n]*R=301', t): bad.append('%s: no 301 in the first version' % path)
d = open(os.path.join(R, 'docs/ETET_OLD_ADDRESSES.md'), encoding='utf-8').read()
for need in ('NEVER redirected', 'source=pwa', 'Roll-back', 'NOT run on LiteSpeed', 'GET and HEAD', 'Sec-Fetch-Dest', 'ONE app at a time', '.bak5'):
    if need not in d: bad.append('doc must mention: %s' % need)
if bad:
    print('\n'.join(bad)); sys.exit(1)
print('old-address redirect: ok (%d files)' % len(want))
