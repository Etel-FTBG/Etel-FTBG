#!/usr/bin/env python3
"""The Delivery & Ride terms (delivery/terms.html) must not name a fixed platform-fee percentage (4 Dec 2026): the real rate is set in the admin
(Ride > Pricing > Commission: launch phases, then the standard rate) and shown to each driver in the driver app. The text must say launch rates
first and then the standard rate, and that the driver sees their own rate."""
import os, re, sys
R = os.path.join(os.path.dirname(__file__), '..', '..', '..')
t = open(os.path.join(R, 'delivery/terms.html'), encoding='utf-8').read()
txt = re.sub(r'<[^>]+>', ' ', t)
bad = []
for m in re.finditer(r'[^.]*\bfee\b[^.]*', txt, re.I):
    if re.search(r'\d+(\.\d+)?\s*%', m.group(0)): bad.append('a fee sentence names a fixed percentage: ' + ' '.join(m.group(0).split())[:120])
for must in ('launch rates', 'standard rate', 'driver app'):
    if must not in txt: bad.append('terms.html must say: ' + must)
if bad:
    print('FAIL check_terms_fee:\n - ' + '\n - '.join(bad)); sys.exit(1)
print('ok check_terms_fee')
