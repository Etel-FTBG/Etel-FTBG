#!/usr/bin/env python3
"""Driver sign-in page on a short name: ride.etel.et/driver/login.html must exist (it used to be a 404). ASCII only."""
import os, re, sys
ROOT = os.environ.get('ETEL_ROOT') or os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
bad = []
for app in ('driver', 'courier'):
    p = os.path.join(ROOT, 'delivery', app, 'login.html')
    if not os.path.isfile(p):
        bad.append(app + '/login.html is missing'); continue
    t = open(p, encoding='utf-8').read()
    if 'location.replace' not in t: bad.append(app + ': no redirect')
    if "'/' + '" + app not in t and ('/' + app + '/') not in t: bad.append(app + ': does not find the app folder')
    if 'login.html' not in t: bad.append(app + ': does not point to the main login.html')
    if 'location.search' not in t: bad.append(app + ': does not keep the query (redirect and role)')
    if 'noindex' not in t: bad.append(app + ': no noindex')
    if re.search(r'[^\x00-\x7f]', t): bad.append(app + ': not ASCII')
    if len(t) > 3000: bad.append(app + ': too big')
if bad:
    print('FAIL: ' + '; '.join(bad)); sys.exit(1)
print('ok: driver and courier login.html redirect pages exist')
