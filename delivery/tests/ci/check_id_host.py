#!/usr/bin/env python3
"""EtelId can answer on a second name (id.etel.et, 29 Nov 2026) whose web root is the EtelId folder only.
1. EtelId pages never link a sibling system (Group icons, AI widget, Delivery files) with a root-relative path: they use etelid_sites_root();
2. the address of the sibling systems is not taken from the host EtelId is opened on any more;
3. the console gets the main site address; the main site's CORS lists name https://id.etel.et;
4. the master page can be built with its EtelId links on id.etel.et; the plan exists."""
import os, re, sys, tempfile
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
def read(p): return open(os.path.join(R, p), encoding='utf-8', errors='ignore').read()
bad = []
if 'function etelid_sites_root()' not in read('EtelId/etel-id.php'): bad.append('EtelId/etel-id.php: etelid_sites_root() is missing')
for root, _d, fs in os.walk(os.path.join(R, 'EtelId')):
    rr = root.replace('\\', '/')
    if '/tests' in rr or 'wp-' in rr: continue
    for f in fs:
        if not f.endswith(('.php', '.js')): continue
        p = os.path.join(root, f); rel = os.path.relpath(p, R)
        t = open(p, encoding='utf-8', errors='ignore').read()
        if re.search(r'''(?:href|src)=["']/(?:EtelGroup|EtelAi|delivery|Etel\.Pay|EtelGebeya|EtelTaxi)/''', t): bad.append(rel + ': a link to a sibling system is root-relative (use etelid_sites_root())')
        if '$home_parts' in t and '$site_root' in t: bad.append(rel + ': the sibling-systems address is still taken from home_url() (use etelid_sites_root())')
if 'C.sites' not in read('EtelId/public/js/etelid-console.js') or "'sites'" not in read('EtelId/templates/admin-console.php'): bad.append('the admin console does not get the main site address')
for rel in ('delivery/api/upload.php', 'delivery/api/etel-os.php', 'EtelAi/api/chat.php', 'Etel.Pay/wallet/api/v2_verify.php', 'EtelGroup/php/contact.php'):
    if 'https://id.etel.et' not in read(rel): bad.append(rel + ': CORS list does not name https://id.etel.et')
sys.path.insert(0, os.path.join(R, 'tools', 'etet'))
import build_master_site as B
B.ID_HOST = 'id.etel.et'; out = os.path.join(tempfile.mkdtemp(), 'site'); B.build(out); B.ID_HOST = ''
t = open(os.path.join(out, 'index.html'), encoding='utf-8').read()
if 'https://id.etel.et/etel-id/apply/' not in t or re.search(r'ethelmarket\.com/EtelId', t): bad.append('the master page built with --id-host still links ethelmarket.com/EtelId')
for f in ('docs/ETET_ID.md',):
    if not os.path.exists(os.path.join(R, f)): bad.append('missing ' + f)
if bad:
    print('FAIL check_id_host:\n - ' + '\n - '.join(bad[:30])); sys.exit(1)
print('ok check_id_host')
