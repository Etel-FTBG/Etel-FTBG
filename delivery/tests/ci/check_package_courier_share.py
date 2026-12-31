#!/usr/bin/env python3
"""Code guard: a package saves the courier's share when it is booked, from the PACKAGE company percent (package setting company_pct, default 10,
so the courier gets 90); food keeps its own (dfee_company_pct). The admin edits the package percent in Admin > Packages > Rules.
Real proofs: tests/package_courier_share_smoke.py (server) and tests/ui_admin_package_prices.js (admin screen)."""
import os, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
pk = rd('api/lib/package_orders.php')
need("'company_pct' => 10" in pk, 'package_orders.php: the package company percent defaults to 10')
need("etel_package_setting($pdo, 'company_pct')" in pk and "etel_dfee_split($price, $cpct)" in pk, 'package_orders.php: the share is worked out from the PACKAGE percent with etel_dfee_split')
need("UPDATE orders SET courier_pay = ?, courier_pay_note = ? WHERE id = ?" in pk, 'package_orders.php: the share is saved on the order (courier_pay and courier_pay_note)')
need("etel_dfee_settings" not in pk and "$dg['company_pct']" not in pk and "'dfee_enabled'" not in pk, 'package_orders.php: packages must not read the food percent or the food switch')
need(pk.index('courier_pay = ?') < pk.index('etel_dispatch_order($pdo, $order_id);'), 'package_orders.php: the share is saved before the order is dispatched to couriers')
need(pk.count("The company share must be a percent from 0 to 100.") >= 2, 'package_orders.php: both save paths refuse a percent above 100')
need(all(ord(c) < 128 for c in pk), 'package_orders.php: ASCII only')
need('package_courier_share_smoke.py' in rd('tests/ci/run_integration.sh'), 'run_integration.sh must run tests/package_courier_share_smoke.py')
core = rd('api/lib/delivery_order_core.php')
need("etel_dfee_for_order" in core and "$dfee['courier']" in core, 'food orders still save their share the same way (delivery_order_core.php)')
js = rd('js/admin-packages.js')
need('data-setting="company_pct"' in js and 'Company keeps (%)' in js and 'shareCard()' in js, 'admin-packages.js: the Company share card in the Rules tab')
need('admin-packages.js?v=9' in rd('admin.html') or 'admin-packages.js?v=1' in rd('admin.html'), 'admin.html must load admin-packages.js with a bumped ?v=')
import re
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", rd('sw.js'))
need(m and int(m.group(1)) >= 482, 'sw.js CACHE_NAME must be etel-v482 or newer')
if bad:
    print('FAIL check_package_courier_share'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_package_courier_share')
