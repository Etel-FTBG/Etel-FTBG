#!/usr/bin/env python3
"""Phase 2 of etel.et (1 Dec 2026): etel.et is the main address in everything a search engine or a share card reads.
1. The Group page, the legal pages and the portfolio page: canonical, hreflang, og:url, og:image, twitter:image and JSON-LD urls name https://etel.et, never ethelmarket.com.
2. The Group page JSON-LD sameAs keeps BOTH names (etel.et, id.etel.et, ethelmarket.com) so the old address stays linked to the same company.
3. sitemap.xml lists only etel.et addresses; robots.txt points at https://etel.et/sitemap.xml.
4. The Group page has no https://ethelmarket.com/logo.png (that file does not exist) and no og-image.jpg.
5. The four short app addresses are in the JSON-LD sameAs and in the Apps row of the contact area; they are NOT in sitemap.xml (they redirect and sit behind Coming Soon: a sitemap lists final pages on its own host).
6. The contact e-mail stays info@ethelmarket.com (the mail has not moved)."""
import os, re, sys
R = os.path.join(os.path.dirname(__file__), '..', '..', '..')
rd = lambda p: open(os.path.join(R, p), encoding='utf-8').read()
bad = []
SEO = re.compile(r'rel="canonical"|hreflang|og:url|og:image|twitter:image|"url"\s*:|"item"\s*:|"logo"\s*:|"urlTemplate"\s*:', re.I)
for f in ('EtelGroup/index.html', 'terms.html', 'privacy.html', 'cookie-policy.html', 'portfolio.html'):
    for i, l in enumerate(rd(f).split('\n'), 1):
        if SEO.search(l) and re.search(r'https://(?:www\.)?ethelmarket\.com', l):
            bad.append('%s:%d SEO line still names ethelmarket.com: %s' % (f, i, l.strip()[:90]))
g = rd('EtelGroup/index.html')
for must in ('"https://ride.etel.et"', '"https://delivery.etel.et"', '"https://pay.etel.et"', '"https://gas.etel.et"', 'href="https://ride.etel.et/"', 'href="https://gas.etel.et/"', '"https://etel.et"', '"https://id.etel.et"', '"https://ethelmarket.com"', '"https://ethelmarket.com/EtelId"', 'rel="canonical" href="https://etel.et/"'):
    if must not in g: bad.append('EtelGroup/index.html must contain ' + must)
if 'ethelmarket.com/logo.png' in g or 'og-image.jpg' in g: bad.append('EtelGroup/index.html names a file that does not exist (logo.png / og-image.jpg)')
for host in ('ride', 'delivery', 'pay', 'gas'):
    if host + '.etel.et' in rd('sitemap.xml'): bad.append('sitemap.xml must not list %s.etel.et (it redirects; a sitemap lists final pages)' % host)
if 'info@ethelmarket.com' not in g: bad.append('the contact e-mail must stay info@ethelmarket.com')
locs = re.findall(r'<loc>([^<]+)</loc>', rd('sitemap.xml'))
if not locs or any(not u.startswith('https://etel.et/') for u in locs): bad.append('sitemap.xml must list only https://etel.et/ addresses: %s' % locs)
if 'Sitemap: https://etel.et/sitemap.xml' not in rd('robots.txt'): bad.append('robots.txt must point at https://etel.et/sitemap.xml')
if bad:
    print('FAIL check_etet_seo:\n - ' + '\n - '.join(bad)); sys.exit(1)
print('ok check_etet_seo')
