#!/usr/bin/env python3
"""Courier L2 (Call shop + trip time): code guard. Real proofs: tests/courier_shop_phone_smoke.py (server, throwaway database) and the UI tests of K4, K5 and K8.
Server change is read-only: the courier's OWN order list (courier_get_my_orders) now carries courier_accepted_at and the shop phone, the phone only while the order is in progress.
Fails on the old code: no sg_phone / courier_accepted_at in the list, the phone given for delivered orders, no Call shop tile, no trip time."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
oc = rd('api/controllers/OrderController.php')
blk = oc.split("case 'courier_get_my_orders'", 1)[1].split("case 'courier_earnings_summary'", 1)[0] if "case 'courier_get_my_orders'" in oc else ''
need('o.courier_accepted_at' in blk, "courier_get_my_orders must return o.courier_accepted_at")
need("CASE WHEN o.status IN ('assigned','picked_up','in_transit') THEN su.phone ELSE NULL END AS sg_phone" in blk, 'courier_get_my_orders: the shop phone only while the order is assigned / picked up / in transit')
need('LEFT JOIN users             su ON su.id = sg.user_id' in blk, 'courier_get_my_orders: the shop phone comes from the shop owner account')
need(not re.search(r"sg_phone", oc.split("case 'courier_get_available_orders'", 1)[1].split("case 'courier_accept_order'", 1)[0]) if "case 'courier_get_available_orders'" in oc and "case 'courier_accept_order'" in oc else True, 'the open jobs list must not carry the shop phone')
need('courier_shop_phone_smoke.py' in rd('tests/ci/run_integration.sh'), 'run_integration.sh must run tests/courier_shop_phone_smoke.py')
k4, k5, k8 = rd('js/courier-k4.js'), rd('js/courier-k5.js'), rd('js/courier-k8.js')
need('sg_phone' in k4 and "'tel:'" in k4 and 'Call shop' in k4, 'courier-k4.js: Call shop is a tel: link from sg_phone')
need('courier_accepted_at' in k5 and 'tripMin' in k5 and 'Trip time' in k5, 'courier-k5.js: trip time on Delivered')
need('courier_accepted_at' in k8 and 'tripMin' in k8, 'courier-k8.js: trip time in History')
for n, t in (('courier-k4.js', k4), ('courier-k5.js', k5), ('courier-k8.js', k8)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
sw = rd('sw.js'); m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 458, 'sw.js CACHE_NAME must be etel-v458 or newer')
if bad:
    print('FAIL check_courier_l2'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_courier_l2')
