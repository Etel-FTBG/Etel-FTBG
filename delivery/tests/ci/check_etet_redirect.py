#!/usr/bin/env python3
"""Page-only redirect ethelmarket.com -> etel.et (docs/ETET_REDIRECT.md, 1 Dec 2026).
The block in the doc must: match only the ethelmarket.com host, only GET/HEAD, only the five public page names (and the home page);
never name an app / EtelId / API / php / apk path; point at https://etel.et/; and start as a 302 (a 301 only after a week of tests)."""
import os, re, sys
R = os.path.join(os.path.dirname(__file__), '..', '..', '..')
d = open(os.path.join(R, 'docs/ETET_REDIRECT.md'), encoding='utf-8').read()
bad = []
m = re.search(r'```apache\n(.*?)```', d, re.S)
if not m: bad.append('the doc must hold the .htaccess block'); blk = ''
else: blk = m.group(1)
if 'RewriteCond %{HTTP_HOST} ^(www\\.)?ethelmarket\\.com$ [NC]' not in blk: bad.append('the rule must match only the ethelmarket.com host')
if 'RewriteCond %{REQUEST_METHOD} ^(GET|HEAD)$' not in blk: bad.append('the rule must match only GET and HEAD')
r = re.search(r'RewriteRule \^\(([^)]*)\)\?\$ (\S+) (\[[^\]]*\])', blk)
if not r: bad.append('the RewriteRule must be ^(page|page...)?$')
else:
    names = r.group(1).split('|')
    allowed = {'index\\.html', 'privacy\\.html', 'terms\\.html', 'cookie-policy\\.html', 'portfolio\\.html'}
    if set(names) != allowed: bad.append('the rule must list exactly the five public pages, found %s' % names)
    for n in names:
        f = n.replace('\\', '')
        # index.html is the live home page copy on the server (not kept in the repo); the other four are repo files
        if f != 'index.html' and not os.path.exists(os.path.join(R, f)): bad.append('the page %s does not exist in the repo' % f)
    if r.group(2) != 'https://etel.et/$1': bad.append('the target must be https://etel.et/$1')
    if 'R=302' not in r.group(3): bad.append('the first version must be a 302 (R=302)')
for never in ('EtelId', 'delivery', 'Etel.Pay', 'EtelTaxi', 'EtelGebeya', 'Madeya', 'EtelAi', 'robots', 'sitemap', '.php', '.apk'):
    if never in blk: bad.append('the block must not name %s (it must never be redirected)' % never)
if 'NEVER redirected' not in d or 'R=301' not in d: bad.append('the doc must list what is never redirected and the later 301 step')
if bad:
    print('FAIL check_etet_redirect:\n - ' + '\n - '.join(bad)); sys.exit(1)
print('ok check_etet_redirect')
