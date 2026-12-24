#!/usr/bin/env python3
"""Master page M3: "What do you need now?" tiles from the company list, and the one-account Etel-ID block."""
import os
import re
import sys

root = os.path.abspath(os.path.join(__file__, '..', '..', '..', '..'))


def rd(p):
    f = os.path.join(root, 'EtelGroup', p)
    return open(f, encoding='utf-8').read() if os.path.exists(f) else ''


page, bad = rd('index.html'), []
need = lambda ok, msg: ok or bad.append(msg)
m = re.search(r'<section id="services".*?</section>', page, re.S)
sec = m.group(0) if m else ''
need('What do you need now?' in sec, 'heading missing')
need(re.findall(r'data-svc="([a-z]+)"', sec) == ['ride', 'food', 'package', 'gas'], '4 tiles: ride, food, package, gas')
need('companies-grid-live' not in page and 'co-hub' not in page, 'the old live cards / second coin ring must be gone')
need('companies-grid-soon' in sec, 'coming-soon cards (Notify me) must stay until M4')
need('id="account"' in sec and 'Create your Etel-ID' in sec and 'href="/EtelId/etel-id/apply/"' in sec, 'one-account block')
need('href="#account"' in page, 'the Etel-ID link in the top bar must open the new block')
need('id="card-tier-display"' in page, 'card tiers must stay until the About page (M5)')
need("data-svc" in rd('js/eg-master.js') and 'js/eg-master.js?v=' in page, 'tiles are not filled from the company list')
if bad:
    print('FAIL:\n  ' + '\n  '.join(bad))
    sys.exit(1)
print('ok: master page M3 (services and account)')
