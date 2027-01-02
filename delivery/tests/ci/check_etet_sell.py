#!/usr/bin/env python3
"""sell.etel.et (docs/ETET_SELL.md): the page exists, every file and page it names exists, the .htaccess block only touches that
name and has no permanent redirect, every English text on the page has an Amharic line, and apply.js opens the business form."""
import os, re, sys
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
rd = lambda p: open(os.path.join(R, p), encoding='utf-8').read()
bad = []
page = rd('delivery/sell.html'); js = rd('delivery/js/sell.js')
for ref in re.findall(r'(?:href|src)="([^"]+)"', page):
    p = ref.split('?')[0]
    if p == 'sell' or p.startswith('/'): continue
    if not os.path.exists(os.path.join(R, 'delivery', p)): bad.append('sell.html names a missing file: ' + ref)
for k in set(re.findall(r'data-t="(\w+)"', page)):
    if not re.search(r'\b%s:' % k, js): bad.append('no Amharic for ' + k)
m = re.search(r'```apache\n(.*?)```', rd('docs/ETET_SELL.md'), re.S)
lines = [l for l in (m.group(1) if m else '').split('\n') if l.strip() and not l.startswith('#')]
if not lines: bad.append('the doc must hold the .htaccess block')
for i, l in enumerate(lines):
    if l.startswith('RewriteRule '):
        if 'R=301' in l: bad.append('no 301: ' + l)
        j = i - 1
        while j >= 0 and lines[j].startswith('RewriteCond %{DOCUMENT_ROOT}'): j -= 1
        if j < 0 or lines[j] != r'RewriteCond %{HTTP_HOST} ^sell\.etel\.et$ [NC]': bad.append('a rule without the sell host condition: ' + l)
if 'job=business' not in rd('delivery/js/apply.js') and 'job=business(' not in rd('delivery/js/apply.js'): bad.append('apply.js must read job=business')
if bad:
    print('FAIL check_etet_sell:\n - ' + '\n - '.join(bad)); sys.exit(1)
print('ok check_etet_sell')
