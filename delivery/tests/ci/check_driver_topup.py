#!/usr/bin/env python3
"""Driver top-up ways (Phase 2 Money): code guard. Real proofs: tests/driver_topup_ways_smoke.py (server, CI integration job) and tests/ui_driver_topup.js (browser, by hand).
Fails on the old code: no controller, no route, no admin card, the two old Top Up buttons still open the old dark modals, Chapa top-up not settled."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
boot = rd('api/boot.php'); ctl = rd('api/controllers/DriverTopupWaysController.php'); cb = rd('api/chapa_bridge.php'); cr = rd('api/chapa-return.php')
for a in ('driver_topup_ways', 'driver_topup_chapa_init', 'driver_topup_cash_request', 'admin_topup_ways_get', 'admin_topup_ways_save'):
    need("case '%s':" % a in boot and "case '%s': {" % a in ctl, 'boot.php must route %s to DriverTopupWaysController.php' % a)
need('DriverTopupWaysController.php' in boot, 'boot.php must load DriverTopupWaysController.php')
need("require_admin($pdo, 'finance.view')" in ctl and "require_admin($pdo, 'finance.manage')" in ctl, 'the admin actions need finance.view / finance.manage')
need('rate_limit_check' in ctl, 'Chapa and cash requests must be rate limited')
need("'cash_agent'" in ctl and "'pending'" in ctl, 'cash requests land as pending')
need("kind'] === 'topup'" in cb and 'driver_etel_money_topups' in cb and 'beginTransaction' in cb, 'chapa_settle must credit a topup in a transaction')
need("'topup'" in cr and 'driver/index.html' in cr, 'chapa-return.php must send a topup back to the driver app')
need('chapa_enabled()' in ctl, 'Chapa is offered only when it is set up')
need(all(ord(c) < 128 for c in ctl + cb + cr), 'PHP must be ASCII only')
need(len(ctl.encode()) < 30000, 'controller too big')
idx = rd('driver/index.html'); js = rd('js/driver-topup.js'); css = rd('css/driver-topup.css'); adm = rd('js/admin-topup-ways.js'); ah = rd('admin.html')
need('driver-topup.css?v=2' in idx and 'driver-topup.js?v=1' in idx, 'driver/index.html must load driver-topup.css and driver-topup.js (pins ?v=2 / ?v=1)')
need(idx.index('driver-topup.css') < idx.index('driver-contrast.css'), 'driver-topup.css must load before driver-contrast.css')
for k in ('driver_topup_ways', 'driver_topup_chapa_init', 'driver_topup_cash_request', 'driver_topup_etel_money', 'driver_submit_manual_topup', 'etel:bundle-ready', 'openEtelMoneyTopup', 'openManualTopupModal'):
    need(k in js, 'driver-topup.js must use ' + k)
need('\\u' in js, 'driver-topup.js: Amharic draft (as \\u escapes) missing')
need('%' not in js, 'driver-topup.js: no % (no fee percent, no modulo)')
need('onclick=' not in js and '.onclick' not in js and 'data-no-i18n' not in js.replace('<b dir="ltr" data-no-i18n>', ''), 'driver-topup.js: no inline handlers; only the numbers carry data-no-i18n')
for n, t in (('driver-topup.js', js), ('driver-topup.css', css), ('admin-topup-ways.js', adm)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', css), 'driver-topup.css: nothing under 13px')
need(not re.search(r'gradient|glow', css), 'driver-topup.css: no gradient or glow')
need('tw-on' in css and 'light-mode' in css, 'driver-topup.css: themed modal for light and dark')
need('admin-topup-ways.js' in ah and ah.index('admin-topup-ways.js') > ah.index('admin-ride-payments.js'), 'admin.html must load admin-topup-ways.js after admin-ride-payments.js')
need('admin_topup_ways_get' in adm and 'admin_topup_ways_save' in adm and 'esc(' in adm, 'admin-topup-ways.js: the two admin actions, values escaped')
need('driver_topup_ways_smoke.py' in rd('tests/ci/run_integration.sh'), 'run_integration.sh must run driver_topup_ways_smoke.py')
sw = rd('sw.js'); need(re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw) and int(re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw).group(1)) >= 413, 'sw.js CACHE_NAME must be etel-v413 or higher')
if bad:
    print('check_driver_topup: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_driver_topup: OK')
