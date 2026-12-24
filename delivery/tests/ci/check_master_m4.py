#!/usr/bin/env python3
"""Master page M4: Earn with ETEL, the About card, Coming next, contact and the short footer."""
import os
import re
import sys

root = os.path.abspath(os.path.join(__file__, '..', '..', '..', '..'))


def rd(p):
    return open(os.path.join(root, 'EtelGroup', p), encoding='utf-8').read()


page, bad = rd('index.html'), []
need = lambda ok, msg: ok or bad.append(msg)


def sec(i):
    m = re.search(r'<section id="%s".*?</section>' % i, page, re.S)
    return m.group(0) if m else ''


earn = sec('earn')
for h in ('/delivery/login.html?mode=register&amp;role=driver', '/delivery/login.html?mode=register&amp;role=courier', '/delivery/agent/', '/delivery/login.html?mode=register&amp;role=service_giver'):
    need('href="%s"' % h in earn, 'earn link missing: ' + h)
card = sec('about-card')
need('Built in Hawassa, for Ethiopia.' in card and 'data-co-count="live"' in card, 'About card')
need(not re.search(r'>\s*\d+\s*<', card), 'a typed number in the About card')
need('data-lead="1"' not in card and 'eg-founder' in card and 'hidden' in card, 'founder block must be hidden until a name is saved')
need('id="eg-soon"' in sec('soon'), 'Coming next row')
contact = sec('contact')
need('id="etel-contact-form"' in contact and 'data-sc="contact_phone"' in contact and 'social_telegram' in contact, 'contact block')
for gone in ('id="platform"', 'id="stats"', 'footer-companies-list', 'companies-grid-soon', 'footer-coin-img'):
    need(gone not in page, 'old part still there: ' + gone)
need('<details class="eg-apps-all"' in page and 'id="egap-footer"' in page, 'the APK list must stay (folded)')
schema = rd('api/site_content.php')
need("'contact_phone'" in schema and "'regions_active'" not in schema and "'stat1_label'" not in schema, 'Admin keys')
if bad:
    print('FAIL:\n  ' + '\n  '.join(bad))
    sys.exit(1)
print('ok: master page M4 (earn, about, coming next, contact, footer)')
