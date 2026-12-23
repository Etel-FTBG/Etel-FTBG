#!/usr/bin/env python3
"""The Service page must link its OWN manifest. Without a link, core.js (pwaInit) adds the Delivery manifest (manifest.php), so PWABuilder and
"Install app" on the Service page gave the Delivery name, start page and logo. The other app pages must keep their own manifest. ASCII only."""
import json, os, re, sys
ROOT = os.environ.get('ETEL_ROOT') or os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
D = os.path.join(ROOT, 'delivery')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
html = rd('servicegiver.html'); head = html.split('</head>')[0]
links = re.findall(r'<link[^>]*rel=["\']manifest["\'][^>]*>', head)
if len(links) != 1 or 'manifest-service.json' not in links[0]:
    bad.append('servicegiver.html must link manifest-service.json once in the head (found %s)' % (links or 'none'))
if links and head.index(links[0]) > head.index('js/core.js'):
    bad.append('the manifest link must come before js/core.js (so pwaInit does not add the Delivery manifest)')
m = json.loads(rd('manifest-service.json'))
if 'servicegiver.html' not in m.get('start_url', ''): bad.append('manifest-service.json start_url must open servicegiver.html')
for ic in m.get('icons', []):
    if not os.path.exists(os.path.join(D, ic['src'].replace('/delivery/', '', 1).lstrip('/'))): bad.append('manifest-service.json icon missing: ' + ic['src'])
if not any('service-icon-512' in i['src'] for i in m.get('icons', [])): bad.append('manifest-service.json needs service-icon-512.png')
for page, mf in (('ride/index.html', 'manifest-ride.json'), ('driver/index.html', 'manifest-driver.json'), ('courier/index.html', 'manifest-courier.json'), ('customer.html', 'manifest.json')):
    h = rd(page).split('</head>')[0]
    if mf not in h: bad.append(page + ' must link ' + mf)
sw = rd('sw.js'); mm = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
if not (mm and int(mm.group(1)) >= 444): bad.append("sw.js CACHE_NAME must be etel-v444 or higher (servicegiver.html is cached by the service worker)")
if bad:
    print('check_service_manifest: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_service_manifest: OK')
