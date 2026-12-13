#!/usr/bin/env python3
"""Brand colours (Phase 2, colours C1): code guard. The real proof is tests/brand_colors_smoke.py (needs the test database).
Fails on the old code: no lib, no controller, actions not routed in boot.php."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
lib = rd('api/lib/brand_colors.php'); ctl = rd('api/controllers/BrandColorsController.php'); boot = rd('api/boot.php')
for a in ('get_brand_colors', 'admin_brand_colors_check', 'admin_brand_colors_save', 'admin_brand_colors_reset'):
    need("case '%s'" % a in boot, 'boot.php must route ' + a)
    need("case '%s'" % a in ctl, 'controller must handle ' + a)
need("require __DIR__ . '/controllers/BrandColorsController.php'" in boot, 'boot.php must load BrandColorsController.php')
m = re.search(r"case 'admin_brand_colors_save'.*?break;", ctl, re.S)
need(m and "require_admin($pdo, 'settings.manage')" in m.group(0), 'save must need settings.manage')
need(m and 'etel_staff_log' in m.group(0), 'save must write the staff log')
m = re.search(r"case 'admin_brand_colors_reset'.*?break;", ctl, re.S)
need(m and "require_admin($pdo, 'settings.manage')" in m.group(0), 'reset must need settings.manage')
m = re.search(r"case 'admin_brand_colors_check'.*?break;", ctl, re.S)
need(m and "require_admin($pdo, 'settings.view')" in m.group(0), 'check must need settings.view')
m = re.search(r"case 'get_brand_colors'.*?break;", ctl, re.S)
need(m and 'require_admin' not in m.group(0), 'get_brand_colors must be public')
for k in ('app_hub_settings', 'etel_bc_contrast', 'etel_bc_validate', 'etel_bc_payload'):
    need(k in lib, 'lib missing ' + k)
need(not re.search(r'sos|error', lib.split('function etel_bc_slots')[1].split('}')[0], re.I), 'SOS and error red are not customisable')
for n, t in (('lib', lib), ('controller', ctl)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
need('brand_colors_smoke.py' in rd('tests/ci/run_integration.sh'), 'run_integration.sh must run brand_colors_smoke.py')
if bad:
    print('FAIL check_brand_colors'); [print(' - ' + b) for b in bad]; sys.exit(1)
print('OK check_brand_colors')
