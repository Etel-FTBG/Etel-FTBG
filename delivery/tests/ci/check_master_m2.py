#!/usr/bin/env python3
"""Master page M2: the new hero - the big coin once, the promise, one gold button, 4 trust points, 2 app pictures."""
import os
import re
import sys

root = os.path.abspath(os.path.join(__file__, '..', '..', '..', '..'))


def rd(p):
    return open(os.path.join(root, 'EtelGroup', p), encoding='utf-8').read()


page = rd('index.html')
bad = []
need = lambda ok, msg: ok or bad.append(msg)
m = re.search(r'<section id="hero".*?</section>', page, re.S)
hero = m.group(0) if m else ''
need(hero.count('etel-group-master.webp') == 1, 'the big coin must be in the hero exactly once')
need('Everything you need in Hawassa, in' in hero and 'Live in Hawassa now' in hero, 'new headline / "Live in Hawassa now" missing')
need(hero.count('eg-btn-gold') == 1, 'the hero needs ONE gold button')
need('href="/delivery/apk/%E1%8A%A2E_Etel.apk"' in hero and 'href="/delivery/customer.html"' in hero, 'download / open in browser links')
need(len(re.findall(r'class="eg-trust-item"', hero)) == 4, '4 trust points')
need('Telebirr or cash' not in hero, 'rides do not take Telebirr directly: do not claim it')
pics = re.findall(r'<img[^>]+src="/(EtelGroup/img/app-[a-z]+\.webp)\?v=\d+"[^>]*>', hero)
need(len(pics) == 2 and all(os.path.exists(os.path.join(root, p)) for p in pics), '2 app pictures that exist')
need(all('width=' in t and 'height=' in t for t in re.findall(r'<img[^>]*>', hero)), 'hero pictures need width and height')
for k in ('hero_eyebrow', 'hero_eth', 'hero_sub'):
    need('data-sc="%s"' % k in hero, 'Admin text key %s lost' % k)
need('data-sc-h1' in hero, 'Admin headline key lost')
need('hero_location' not in rd('api/site_content.php'), 'Admin still offers the removed location badge')
need('coinWrap' not in rd('js/main.js'), 'dead 3D coin code still in main.js')
if bad:
    print('FAIL:\n  ' + '\n  '.join(bad))
    sys.exit(1)
print('ok: master page M2 (hero)')
