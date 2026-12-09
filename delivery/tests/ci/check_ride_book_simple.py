"""Guards the simpler Book tab: loaded by ride/index.html, no inline handlers, extras are only hidden with a class (never removed)."""
import os
import re
import sys

root = os.path.abspath(os.path.join(__file__, '..', '..', '..', '..'))
read = lambda p: open(os.path.join(root, p), encoding='utf-8', errors='replace').read()
bad = []
if 'ride-book-simple.js' not in read('delivery/ride/index.html'):
    bad.append('ride/index.html does not load ride-book-simple.js')
js = read('delivery/js/ride-book-simple.js')
if re.search(r'\bon(click|change|input)=', js):
    bad.append('ride-book-simple.js must not use inline handlers')
if re.search(r'\.remove\(\)|removeChild|\.innerHTML\s*=\s*[\'"]{2}', js):
    bad.append('ride-book-simple.js must hide the extras, not remove them')
if bad:
    print('FAIL:\n  ' + '\n  '.join(bad)); sys.exit(1)
print('ok: ride simple Book tab wired')
