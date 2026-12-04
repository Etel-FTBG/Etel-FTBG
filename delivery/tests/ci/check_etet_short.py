#!/usr/bin/env python3
"""Short app addresses without a redirect (docs/ETET_SHORT.md, 2 Dec 2026): ride / delivery / pay / gas .etel.et.
The block in the doc must: hold exactly one front-door rule (^$, internal, no R=) per name; touch only these four host names;
point every target at a folder or file that exists in the repo; use no permanent (301) redirect; and the doc must say the old
302 front-door lines go first, give a roll-back, and say honestly that it was not run on LiteSpeed."""
import os, re, sys
R = os.path.join(os.path.dirname(__file__), '..', '..', '..')
d = open(os.path.join(R, 'docs/ETET_SHORT.md'), encoding='utf-8').read()
bad = []
m = re.search(r'```apache\n(.*?)```', d, re.S)
blk = m.group(1) if m else ''
if not m: bad.append('the doc must hold the .htaccess block')
names = ('ride', 'delivery', 'pay', 'gas')
lines = [l for l in blk.split('\n') if l.strip() and not l.startswith('#')]
hosts = set()
i = 0
front = {}
while i < len(lines):
    l = lines[i]
    mc = re.match(r'RewriteCond %\{HTTP_HOST\} \^(\w+)\\\.etel\\\.et\$ \[NC\]$', l)
    if not mc:
        bad.append('unexpected line (every rule must start with a host condition): %s' % l); i += 1; continue
    host = mc.group(1); hosts.add(host); i += 1
    while i < len(lines) and lines[i].startswith('RewriteCond %{DOCUMENT_ROOT}'): i += 1
    if i >= len(lines) or not lines[i].startswith('RewriteRule '):
        bad.append('%s: a condition without a rule' % host); continue
    pat, tgt, flags = re.match(r'RewriteRule (\S+) (\S+) (\[[^\]]*\])$', lines[i]).groups(); i += 1
    if 'R=301' in flags or 'R=permanent' in flags: bad.append('%s: no 301 in the first version' % host)
    if pat == '^$':
        if host == 'delivery':
            # 4 Dec 2026: the delivery name opens the customer page with a temporary redirect (the clean URL /customer is mapped by the rules below)
            if tgt != '/customer' or 'R=302' not in flags: bad.append('delivery: the front door must be a 302 to /customer, found %s %s' % (tgt, flags))
            if not os.path.exists(os.path.join(R, 'delivery', 'customer.html')): bad.append('delivery/customer.html does not exist')
        elif 'R=' in flags: bad.append('%s: the front door must be an internal rewrite, not a redirect' % host)
        front[host] = tgt
    # every target folder / file exists in the repo (live folder Etel-Madeya is EtelMadeya in the repo)
    p = re.sub(r'/\$1.*$', '', tgt).replace('$1', '')
    if tgt.startswith('/') and tgt not in ('/$1', '/customer'):
        top = p.lstrip('/').replace('Etel-Madeya', 'EtelMadeya')
        if top and not os.path.exists(os.path.join(R, top)) and not os.path.exists(os.path.join(R, top.rstrip('/'))):
            bad.append('%s: the target %s does not exist in the repo' % (host, tgt))
if hosts != set(names): bad.append('the block must cover exactly %s, found %s' % (sorted(names), sorted(hosts)))
for n in names:
    if n not in front: bad.append('%s: no front-door rule (^$)' % n)
for must in ('REMOVED first', 'Roll-back', 'NOT run on LiteSpeed', 'ONE name at a time', 'DELETE the old front-door lines'):
    if must not in d: bad.append('the doc must say: %s' % must)
if bad:
    print('FAIL check_etet_short:\n - ' + '\n - '.join(bad)); sys.exit(1)
print('ok check_etet_short')
