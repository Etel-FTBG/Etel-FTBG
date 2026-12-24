#!/usr/bin/env python3
"""Master page M0: no typed company counts, no invented progress bars, Hawassa only, no unproven claims, no empty leader cards."""
import os
import re
import sys

root = os.path.abspath(os.path.join(__file__, '..', '..', '..', '..'))


def rd(p):
    return open(os.path.join(root, 'EtelGroup', p), encoding='utf-8').read()


page = rd('index.html')
manifest = rd('site.webmanifest')
bad = []


def need(ok, msg):
    if not ok:
        bad.append(msg)


for text in (page, manifest, rd('js/main.js')):
    for rx in (r'\b(eight|six)\b', r'\b3 Active\b', r'All Eight', r'8 / 8', r'ስምንት', r'ስድስት',
               r'most ambitious', r'\bpremier\b', r'Africa-Scale', r'Serving Africa', r'ትልቁ ኩባንያ'):
        m = re.search(rx, text, re.I)
        need(not m, 'claim or typed count still there: %s' % (m.group(0) if m else ''))
for word in ('Addis Ababa', 'Dire Dawa', 'Bahir Dar', 'Mekelle', 'Jimma', 'East Africa'):
    need(word not in page, 'place we do not work in: %s' % word)
need('class="bar-item"' not in page, 'progress bars with invented percentages')
need(not re.search(r'class="stat-num[^"]*"[^>]*data-target="[1-9]', page), 'typed number in the counters')
need('data-co-count="soon"' in page and 'data-co-count="live"' in page, 'counts are not filled from the company list')
need('data-co-count' in rd('js/companies-r4.js'), 'companies-r4.js does not fill the counts')
cards = re.findall(r'<div class="ldr-card[ "][^>]*>', rd('about.html'))   # M5: the cards live on the About page
need(len(cards) == 3 and all(' hidden' in c for c in cards), 'the three leader cards must be hidden until a name is saved')
need('Profile coming soon' not in page.split('<body>')[1].split('<!--')[0] and 'ldr-tba' not in page, '"Profile coming soon" still on the page')
need('/EtelGroup/css/eg-master.css?v=' in page, 'eg-master.css not loaded')
schema = rd('api/site_content.php')
need("'bar' . $i" not in schema and "'_value'" not in schema, 'Admin still offers the removed bars / number fields')
if bad:
    print('FAIL:\n  ' + '\n  '.join(dict.fromkeys(bad)))
    sys.exit(1)
print('ok: master page M0 (true counts, Hawassa only, no invented bars or claims)')
