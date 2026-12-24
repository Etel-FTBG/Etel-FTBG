#!/usr/bin/env python3
"""Master page M5: the long sections live on EtelGroup/about.html; the home page links to it."""
import os
import re
import sys

root = os.path.abspath(os.path.join(__file__, '..', '..', '..', '..'))


def rd(p):
    f = os.path.join(root, p)
    return open(f, encoding='utf-8').read() if os.path.exists(f) else ''


home, about, bad = rd('EtelGroup/index.html'), rd('EtelGroup/about.html'), []
need = lambda ok, msg: ok or bad.append(msg)
for i in ('about', 'leadership', 'etel-id'):
    need('<section id="%s"' % i not in home, 'section still on the home page: ' + i)
    need('<section id="%s"' % i in about, 'section missing on about.html: ' + i)
for t in ('Melchizedek', 'Journey', 'Governance', 'data-lead="1"', 'card-tier-display', 'ldr-press-body'):
    need(t in about, 'moved content missing: ' + t)
need('href="/EtelGroup/about.html"' in home and 'href="/EtelGroup/about.html#leadership"' in home, 'home does not link to the About page')
need('site-content-r2.js?v=' in about, 'Admin texts must still work on the About page')
for c in ('all 8 Etel', 'Linked wallet with Telebirr', 'luxury concierge', 'fonts.googleapis'):
    need(c not in about, 'unproven or forbidden text on about.html: ' + c)
need('https://etel.et/EtelGroup/about.html' in rd('sitemap.xml'), 'sitemap')
for f in ('EtelGroup/about.html', 'EtelGroup/css/eg-about.css', 'EtelGroup/js/eg-about.js'):
    need(0 < len(rd(f).encode('utf-8')) < 30000, 'new file missing or over 30KB: ' + f)
need(not re.search(r'(?:href|src)="(?!/|#|https:|mailto:|tel:)', about), 'about.html paths must start with /')
if bad:
    print('FAIL:\n  ' + '\n  '.join(bad))
    sys.exit(1)
print('ok: master page M5 (About page)')
