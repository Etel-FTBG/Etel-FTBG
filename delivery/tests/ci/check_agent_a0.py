"""A0 Agent app bugs: delivery/agent/, 20 Dec 2026. ASCII only.
The Agent app must use ONLY Outfit and Noto Sans Ethiopic (no Syne, Cormorant Garamond, Georgia or other serif), have NO gradients
(css, inline styles or canvas) and no text under 13px. Also: the service worker caches the new fonts, versions were bumped.
Behaviour is checked in a real browser by delivery/tests/ui_agent_a0.js (run by hand)."""
import os
import re

ROOT = __file__.rsplit('/delivery/tests/', 1)[0]
A = os.path.join(ROOT, 'delivery', 'agent')
bad = []
files = {}
for n in sorted(os.listdir(A)):
    if n.endswith(('.css', '.js', '.html')):
        files[n] = open(os.path.join(A, n), encoding='utf-8', errors='replace').read()

for n, txt in files.items():
    if n == 'sw.js':
        continue
    for word in ('Cormorant', 'Syne', 'Georgia', 'JetBrains', 'Playfair'):
        if word in txt:
            bad.append('%s still uses the font %s' % (n, word))
    if re.search(r"font-family:[^;}]*[^-]serif", txt):
        bad.append('%s has a serif font-family' % n)
    if 'gradient' in txt.lower():
        bad.append('%s still has a gradient' % n)
    for m in re.finditer(r'font-size:\s*(\d+(?:\.\d+)?)px', txt):
        if float(m.group(1)) < 13:
            bad.append('%s has text under 13px: font-size:%spx' % (n, m.group(1)))
    for m in re.finditer(r'font:\s*(?:italic\s+)?(?:\d{3}\s+)?(\d+(?:\.\d+)?)px', txt):
        if float(m.group(1)) < 13 and n.endswith('.css'):
            bad.append('%s has text under 13px: font:%spx' % (n, m.group(1)))

css = files.get('app.css', '')
if "font-family:'Outfit'" not in css:
    bad.append('app.css: no Outfit @font-face')
if "--body:'Outfit'" not in css:
    bad.append('app.css: --body must start with Outfit')
if "--disp:'Outfit'" not in css:
    bad.append('app.css: --disp (headings) must be Outfit')
for f in ('outfit-400.woff2', 'outfit-700.woff2'):
    if not os.path.exists(os.path.join(ROOT, 'delivery', 'fonts', f)):
        bad.append('missing font file ' + f)
sw = files.get('sw.js', '')
if 'cormorant' in sw.lower() or 'syne' in sw.lower():
    bad.append('sw.js still caches an old font')
if 'outfit-400.woff2' not in sw or 'outfit-700.woff2' not in sw:
    bad.append('sw.js must cache the Outfit fonts')
m = re.search(r"var CACHE = 'etel-agent-v(\d+)'", sw)
if not m or int(m.group(1)) < 29:
    bad.append('sw.js: CACHE must be etel-agent-v29 or higher')
html = files.get('index.html', '')
for name, low in (('app.css', 11), ('premium.css', 2), ('app.js', 24)):
    m2 = re.search(re.escape(name) + r'\?v=(\d+)', html)
    if not m2 or int(m2.group(1)) < low:
        bad.append('index.html: bump %s to v%d or higher' % (name, low))

if bad:
    print('FAIL: %d problem(s)' % len(bad))
    for b in bad:
        print('  - ' + b)
    raise SystemExit(1)
print('OK: Agent app fonts, gradients and text size are clean')
