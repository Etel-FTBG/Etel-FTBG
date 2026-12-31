#!/usr/bin/env python3
"""Code guard: package orders save the courier's share like shop orders (company keeps dfee_company_pct, courier gets the rest).
Real proof: tests/package_courier_share_smoke.py (server, throwaway database). Fails on the old code: no share saved for packages."""
import os, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
pk = rd('api/lib/package_orders.php')
need("etel_dfee_split($price, $dg['company_pct'])" in pk, 'package_orders.php: the share is worked out with etel_dfee_split from the admin company percent')
need("UPDATE orders SET courier_pay = ?, courier_pay_note = ? WHERE id = ?" in pk, 'package_orders.php: the share is saved on the order (courier_pay and courier_pay_note)')
need("!empty($dg['enabled'])" in pk, 'package_orders.php: follows the same switch as shop orders (dfee_enabled)')
need(pk.index('courier_pay = ?') < pk.index('etel_dispatch_order($pdo, $order_id);'), 'package_orders.php: the share is saved before the order is dispatched to couriers')
need(all(ord(c) < 128 for c in pk), 'package_orders.php: ASCII only')
need('package_courier_share_smoke.py' in rd('tests/ci/run_integration.sh'), 'run_integration.sh must run tests/package_courier_share_smoke.py')
core = rd('api/lib/delivery_order_core.php')
need("etel_dfee_for_order" in core and "$dfee['courier']" in core, 'shop orders still save their share the same way (delivery_order_core.php)')
if bad:
    print('FAIL check_package_courier_share'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_package_courier_share')
