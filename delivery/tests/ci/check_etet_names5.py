#!/usr/bin/env python3
"""Five new names (docs/ETET_NAMES5.md, 20 Dec 2026): driver / staff / agent / equb / admin .etel.et.
The block in the doc must: cover exactly these five names and no other host; hold one front-door rule (^$, internal, no R=) per name;
point every target at a folder or file that exists in the repo; never target a .html file with the front door (the folder's own rule would
301-redirect it: found on a real Apache); use no 301; and the doc must hold the steps, roll-back and the honest not-tested note.
Also: short-hosts.php lists the five as private (robots Disallow: /), and the Apache harness exists. (The block itself is run on a real Apache
by delivery/tests/etet_names_apache.py, by hand.)"""
import os, re, sys
R = os.path.join(os.path.dirname(__file__), '..', '..', '..')
d = open(os.path.join(R, 'docs/ETET_NAMES5.md'), encoding='utf-8').read()
bad = []
m = re.search(r'```apache\n(.*?)```', d, re.S)
blk = m.group(1) if m else ''
if not m: bad.append('the doc must hold the .htaccess block')
names = ('driver', 'staff', 'agent', 'equb', 'admin')
lines = [l for l in blk.split('\n') if l.strip() and not l.startswith('#')]
hosts, front = set(), {}
i = 0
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
    if 'R=301' in flags or 'R=permanent' in flags: bad.append('%s: no 301' % host)
    if pat == '^$':
        if 'R=' in flags: bad.append('%s: the front door must be an internal rewrite' % host)
        if tgt.endswith('.html'): bad.append('%s: the front door must not target a .html file (the folder rule would 301 it): %s' % (host, tgt))
        front[host] = tgt
    p = re.sub(r'\$1.*$', '', tgt)
    if tgt.startswith('/') and p.strip('/'):
        top = p.strip('/')
        if not os.path.exists(os.path.join(R, top)) and not os.path.exists(os.path.join(R, top + '.html')):
            bad.append('%s: the target %s does not exist in the repo' % (host, tgt))
if hosts != set(names): bad.append('the block must cover exactly %s, found %s' % (sorted(names), sorted(hosts)))
want = {'driver': '/delivery/driver/', 'agent': '/delivery/agent/', 'equb': '/delivery/equb/', 'staff': '/delivery/admin-login', 'admin': '/delivery/admin-login'}
for n, t in want.items():
    if front.get(n) != t: bad.append('%s: the front door must be %s, found %s' % (n, t, front.get(n)))
for must in ('ONE name at a time', 'Roll-back', 'NOT run on LiteSpeed', 'Share document root', 'AutoSSL', 'staff.etel.et opens the staff sign-in page', 'Which admin?'):
    if must not in d: bad.append('the doc must say: %s' % must)
sh = open(os.path.join(R, 'short-hosts.php'), encoding='ascii').read()
for n in names:
    if not re.search(r"'%s\.etel\.et'\s*=>\s*array\(\s*'private' => true" % n, sh): bad.append('short-hosts.php: %s.etel.et must be private' % n)
if not os.path.exists(os.path.join(R, 'delivery/tests/etet_names_apache.py')): bad.append('the Apache harness is missing')
if bad:
    print('FAIL check_etet_names5:\n - ' + '\n - '.join(bad)); sys.exit(1)
print('ok check_etet_names5')
