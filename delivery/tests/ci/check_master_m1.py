#!/usr/bin/env python3
"""Master page M1: self-hosted Outfit + Noto Sans Ethiopic only, no Google Fonts, no font size under 13px, the navy top bar."""
import os
import re
import sys

root = os.path.abspath(os.path.join(__file__, '..', '..', '..', '..'))


def rd(p):
    return open(os.path.join(root, p), encoding='utf-8').read()


page = rd('EtelGroup/index.html')
bad = []
css = [c for c in re.findall(r'href="/(EtelGroup/css/[^"?]+)', page) if c.endswith('.css')]
need = lambda ok, msg: ok or bad.append(msg)
need('fonts.googleapis' not in page and 'fonts.gstatic' not in page, 'Google Fonts still loaded')
new = rd('EtelGroup/css/eg-master.css')
for f in ('outfit-400', 'outfit-700', 'noto-sans-ethiopic-400', 'noto-sans-ethiopic-700'):
    need('/delivery/fonts/%s.woff2' % f in new and os.path.exists(os.path.join(root, 'delivery/fonts/%s.woff2' % f)), 'font %s not self-hosted' % f)
need(css and css[-1].endswith('eg-master.css'), 'eg-master.css must load last')
for f in css + ['EtelGroup/index.html', 'EtelGroup/js/main.js']:
    text = rd(f)
    for m in re.finditer(r'font-size\s*:\s*(clamp\(\s*)?([0-9]*\.?[0-9]+)(px|rem)', text):
        px = float(m.group(2)) * (16 if m.group(3) == 'rem' else 1)
        need(px >= 13, '%s: %s is under 13px' % (f, m.group(0)))
    need(not re.search(r"'(Syne|Cormorant Garamond|JetBrains Mono)'|Georgia", text), '%s names an old font' % f)
nav = re.search(r'<nav id="nav".*?</nav>', page, re.S).group(0)
need(re.findall(r'<li><a href="(#[a-z-]+)"', nav) == ['#services', '#account', '#contact', '#about-card', '#contact'], 'top bar links are not Services, Etel-ID, Work with us, About, Contact')
need('id="egap-nav-btn"' in nav and 'Get the app' in nav, 'no "Get the app" button in the top bar')
need(os.path.getsize(os.path.join(root, 'EtelGroup/css/eg-master.css')) < 30000, 'eg-master.css over 30KB')
if bad:
    print('FAIL:\n  ' + '\n  '.join(list(dict.fromkeys(bad))[:30]))
    sys.exit(1)
print('ok: master page M1 (own fonts, text 13px or more, navy top bar)')
