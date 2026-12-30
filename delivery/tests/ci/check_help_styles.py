#!/usr/bin/env python3
"""The Help page (delivery/help/) borrows ../agent/app.css and adds help/help.css. When the Agent app was redesigned (A1, 20 Dec 2026) it dropped the
.lg-* rules of the Help sign-in screen, and the Help page went unstyled in production without any test noticing. This check fails when a class that
help.js or help/index.html writes in a class="..." attribute is defined in NEITHER of the two stylesheets the page loads. Static; the page itself is
tested by delivery/tests/ui_help_login.js (run by hand)."""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
def read(p):
    return open(os.path.join(ROOT, p), encoding='utf-8').read()

html = read('help/index.html')
loaded = [m for m in re.findall(r'<link[^>]+rel="stylesheet"[^>]+href="([^"?]+)', html)]
fails = []
need = {'../agent/app.css', 'help.css'}
if not need.issubset(set(loaded)):
    fails.append('help/index.html must load ../agent/app.css and help.css (loads: %s)' % loaded)
css = ''
for href in loaded:
    p = os.path.normpath(os.path.join('help', href))
    if os.path.exists(os.path.join(ROOT, p)):
        css += read(p) + '\n'
used = set()
for f in ('help/help.js', 'help/index.html'):
    for attr in re.findall(r'class="([^"]*)"', read(f)):
        if "'" in attr or '+' in attr or '$' in attr:   # a piece of JavaScript that builds the class, not a fixed class list
            continue
        for tok in attr.split():
            if re.match(r'^[a-z][a-z0-9-]*$', tok):
                used.add(tok)
# hooks the script only reads or toggles (no rule needed)
SKIP = set(['noprint', 'on', 'me', 'sup'])
for tok in sorted(used - SKIP):
    if not re.search(r'\.' + re.escape(tok) + r'(?![\w-])', css):
        fails.append('class "%s" is used by the Help page but no loaded stylesheet defines it' % tok)
if os.path.getsize(os.path.join(ROOT, 'help/help.css')) > 30000:
    fails.append('help/help.css is over 30 KB')
if re.search(r'[^\x00-\x7f]', read('help/help.css')):
    fails.append('help/help.css must be ASCII only')
if not re.search(r'help\.css\?v=\d+', html):
    fails.append('help/index.html must link help.css with ?v=')
if fails:
    print('check_help_styles: FAIL')
    for f in fails:
        print('  - ' + f)
    sys.exit(1)
print('check_help_styles: ok (%d classes checked in %d stylesheets)' % (len(used - SKIP), len(loaded)))
