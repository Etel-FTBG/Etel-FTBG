#!/usr/bin/env python3
"""Driver app on a wide screen: the new Home / Money / request / trip / on-trip styles must NOT be phone-only (they showed as bare text on desktop). ASCII only."""
import os, re, sys
ROOT = os.environ.get('ETEL_ROOT') or os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
bad = []
need = {'home': '#d2-home', 'money': '#d6-money', 'request': '.req-card.d3-ok', 'trip': '#d4-trip', 'ontrip': '#d5-trip'}
for n, sel in need.items():
    t = open(os.path.join(ROOT, 'delivery', 'css', 'driver-%s.css' % n), encoding='utf-8').read()
    if re.search(r'^@media \(max-width:\s*899px\)\s*\{\s*$', t, re.M): bad.append('driver-%s.css still wraps its rules in a phones-only media query' % n)
    if '@media (min-width:900px)' not in t or 'max-width:640px' not in t or sel not in t.split('@media (min-width:900px)')[-1]:
        bad.append('driver-%s.css has no centred 640px rule for wide screens' % n)
if bad:
    print('FAIL: ' + '; '.join(bad)); sys.exit(1)
print('ok: driver content blocks are styled at every width')
