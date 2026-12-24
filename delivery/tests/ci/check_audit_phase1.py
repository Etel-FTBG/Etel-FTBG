#!/usr/bin/env python3
"""Website audit, phase 1 (4 Dec 2026). Small public-page fixes that a crawler, a slow phone or a screen reader sees:
1. privacy.html: the security heading is just "Security" (it said "Security & Data & Security").
2. Delivery home: the three banner numbers hold the REAL value in the HTML (not 0); the count-up only starts when JS runs
   and the person has not asked for less motion.
3. Pay login: has a description, a canonical on pay.etel.et, Open Graph tags, one h1, and named icon buttons.
4. Group page: no typed company count in the description (counts come from the company list).
5. The service-worker cache names of Delivery and Pay were bumped so phones get the new pages."""
import os, re, sys
R = os.path.join(os.path.dirname(__file__), '..', '..', '..')
def rd(p): return open(os.path.join(R, p), encoding='utf-8').read()
bad = []
t = rd('privacy.html')
if 'Security &amp; Data &amp; Security' in t or '<h2 id="security">Security</h2>' not in t: bad.append('privacy.html: security heading is wrong')
d = rd('delivery/index.html')
nums = re.findall(r'<div class="hstat-num" data-val="(\d+)" data-suffix="([^"]*)">(.*?)</div>', d)
if len(nums) != 3: bad.append('delivery/index.html: expected 3 hstat-num, found %d' % len(nums))
for val, suf, inner in nums:
    if not inner.startswith(val): bad.append('delivery/index.html: stat %s starts as %r, not the real number' % (val, inner))
if 'prefers-reduced-motion' not in d: bad.append('delivery/index.html: count-up ignores reduced motion')
if re.search(r"\} else \{ stats\.forEach\(run\); \}", d): bad.append('delivery/index.html: old fallback still counts from 0')
p = rd('Etel.Pay/wallet/login.html')
for need in ['<meta name="description"', '<link rel="canonical" href="https://pay.etel.et/">', 'property="og:title"', 'property="og:url"']:
    if need not in p: bad.append('Pay login missing ' + need)
if len(re.findall(r'<h1[ >]', p)) != 1: bad.append('Pay login must have exactly one h1')
for idv in ['ep-lang-btn', 'l-eye']:
    m = re.search(r'<button[^>]*id="%s"[^>]*>' % idv, p)
    if not m or 'aria-label=' not in m.group(0): bad.append('Pay login button %s has no aria-label' % idv)
g = rd('EtelGroup/index.html')
if 'Six live platforms' in g or 'Eight companies, six already live' in g: bad.append('Group description has a typed company count (M0: counts come from the list)')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", rd('delivery/sw.js'))
if not m or int(m.group(1)) < 323: bad.append('delivery/sw.js cache must stay at etel-v323 or higher')
m = re.search(r"CACHE\s*=\s*'etelpay-v(\d+)'", rd('Etel.Pay/wallet/sw.js'))
if not m or int(m.group(1)) < 27: bad.append('Pay sw.js cache must stay at etelpay-v27 or higher')
if bad:
    print('FAIL'); [print(' -', b) for b in bad]; sys.exit(1)
print('OK: audit phase 1 checks passed')
