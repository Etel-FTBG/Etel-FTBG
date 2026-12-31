#!/usr/bin/env python3
"""Phone apps (Trusted Web Activity) for Agent, Equb and Investor, built with PWABuilder like the other five (docs/TWA_AGENT_EQUB_INVESTOR.md).
Static check of what the APKs depend on: assetlinks.json (the proof that the app and the website belong together), each app's manifest and icons,
the page links, and the service worker. Not the APK itself (built outside this repository)."""
import json
import os
import re
import struct
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
fails = []

def read(p):
    return open(os.path.join(ROOT, p), encoding='utf-8').read()

def png_size(p):
    with open(os.path.join(ROOT, p), 'rb') as f:
        h = f.read(24)
    if h[:8] != b'\x89PNG\r\n\x1a\n':
        return None
    return struct.unpack('>II', h[16:24])

# 1. assetlinks.json: the eight apps, one signing key
al = json.loads(read('.well-known/assetlinks.json'))
pk = {}
for e in al:
    t = e.get('target', {})
    if t.get('namespace') != 'android_app' or 'delegate_permission/common.handle_all_urls' not in e.get('relation', []):
        fails.append('assetlinks.json: an entry is not an android_app / handle_all_urls entry')
        continue
    if t['package_name'] in pk:
        fails.append('assetlinks.json: %s is listed twice' % t['package_name'])
    pk[t['package_name']] = t.get('sha256_cert_fingerprints', [])
need = ['com.etel.delivery', 'com.etel.ride', 'com.etel.driver', 'com.etel.courier', 'com.etel.service', 'com.etel.agent', 'com.etel.equb', 'com.etel.investor']
for n in need:
    if n not in pk:
        fails.append('assetlinks.json: %s is missing' % n)
fps = set(tuple(v) for v in pk.values())
if len(fps) != 1:
    fails.append('assetlinks.json: the apps must all use the ONE Etel signing key (found %d different fingerprint lists)' % len(fps))
for v in pk.values():
    for fp in v:
        if not re.match(r'^([0-9A-F]{2}:){31}[0-9A-F]{2}$', fp):
            fails.append('assetlinks.json: a fingerprint is not 32 colon-separated bytes in capitals')

# 2. each app
APPS = {'agent': 'Etel Agent', 'equb': 'Etel Equb', 'investor': 'Etel Investor'}
for app, name in APPS.items():
    base = 'delivery/%s/' % app
    try:
        m = json.loads(read(base + 'manifest.webmanifest'))
    except Exception as e:
        fails.append('%s: manifest.webmanifest is missing or not JSON (%s)' % (app, e)); continue
    if m.get('name') != name:
        fails.append('%s: name must be "%s"' % (app, name))
    if not m.get('short_name'):
        fails.append('%s: short_name is missing' % app)
    if m.get('display') != 'standalone':
        fails.append('%s: display must be standalone' % app)
    st = m.get('start_url', '')
    if re.match(r'^[a-z]+:', st) or st.startswith('//') or not st.startswith('./'):
        fails.append('%s: start_url must be relative to the app folder ("./?source=pwa"), not a full address (PWABuilder glues a full address behind the host and the app never opens)' % app)
    if m.get('scope') != './':
        fails.append('%s: scope must be "./" (the app folder only)' % app)
    for k in ('theme_color', 'background_color'):
        if not re.match(r'^#[0-9a-fA-F]{6}$', m.get(k, '')):
            fails.append('%s: %s must be a #rrggbb colour' % (app, k))
    have = set()
    for ic in m.get('icons', []):
        src = os.path.normpath(os.path.join(base, ic['src'].split('?')[0]))
        if not os.path.exists(os.path.join(ROOT, src)):
            fails.append('%s: icon %s does not exist' % (app, ic['src'])); continue
        want = tuple(int(x) for x in ic['sizes'].split('x'))
        got = png_size(src)
        if got != want:
            fails.append('%s: icon %s is %s but the manifest says %s' % (app, ic['src'], got, want))
        have.add((ic.get('purpose', 'any'), want[0]))
    for need_ic in (('any', 192), ('any', 512), ('maskable', 512)):
        if need_ic not in have:
            fails.append('%s: the manifest needs a %s %dx%d icon (Google Play needs 512 and a maskable one)' % ((app,) + need_ic + (need_ic[1],)))
    html = read(base + 'index.html')
    if not re.search(r'<link rel="manifest" href="manifest\.webmanifest', html):
        fails.append('%s/index.html must link manifest.webmanifest' % app)
    if not re.search(r'<meta name="theme-color" content="#[0-9a-fA-F]{6}"', html):
        fails.append('%s/index.html needs a theme-color meta' % app)
    if not os.path.exists(os.path.join(ROOT, base + 'sw.js')):
        fails.append('%s: sw.js (offline shell) is missing' % app)
    else:
        sw = read(base + 'sw.js')
        if '/api/' not in sw:
            fails.append('%s/sw.js must never cache API calls (/api/)' % app)
        if re.search(r'[^\x00-\x7f]', sw):
            fails.append('%s/sw.js must be ASCII only' % app)
    registered = ('serviceWorker' in read(base + 'app.js')) if app == 'agent' else ('pwa-sw-register.js' in html and 'data-sw="sw.js"' in html)
    if not registered:
        fails.append('%s: the page does not register its service worker' % app)
    if not re.search(r'com\.etel\.%s' % app, read('docs/TWA_AGENT_EQUB_INVESTOR.md')):
        fails.append('docs/TWA_AGENT_EQUB_INVESTOR.md must give the package id com.etel.%s' % app)

if fails:
    print('check_twa_apps: FAIL')
    for f in fails:
        print('  - ' + f)
    sys.exit(1)
print('check_twa_apps: ok (8 apps in assetlinks.json, 3 manifests, icons, service workers)')
