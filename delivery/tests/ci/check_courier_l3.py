#!/usr/bin/env python3
"""Courier L3 (Busy now chip): code guard. Real proofs: tests/courier_demand_smoke.py (server, throwaway database) and tests/ui_courier_k2.js (Playwright).
Server change is read-only: each hot area in courier_get_demand now carries the NAME of the nearest zone (a public place name, from api/lib/zones.php).
Fails on the old code: no area name in the demand answer, no Busy now chip on Home, the chip shown for a quiet area."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
oc = rd('api/controllers/OrderController.php')
blk = oc.split("case 'courier_get_demand'", 1)[1].split("case 'courier_get_profile'", 1)[0] if "case 'courier_get_demand'" in oc else ''
need("'area' => etel_zone_nearest($lat, $lng)" in blk and "lib/zones.php" in blk, "courier_get_demand: each area carries the nearest zone NAME (etel_zone_nearest)")
need(not re.search(r"order_code|recipient|customer_id|phone", blk.split('$out[] = array(', 1)[1].split('usort', 1)[0]) if '$out[] = array(' in blk else False, 'courier_get_demand: the answer stays counts and a place name only')
need("area" in rd('tests/courier_demand_smoke.py') and 'Stadium' in rd('tests/courier_demand_smoke.py'), 'courier_demand_smoke.py must check the area name')
need('courier_demand_smoke.py' in rd('tests/ci/run_integration.sh'), 'run_integration.sh must run courier_demand_smoke.py')
k2 = rd('js/courier-k2.js')
need("courier_get_demand" in k2 and 'k2-busy' in k2 and "'Busy now'" in k2 and "'high'" in k2 and "'med'" in k2, 'courier-k2.js: the Busy now chip from courier_get_demand, only for med or high areas')
need(all(ord(c) < 128 for c in k2) and len(k2.encode()) < 30000, 'courier-k2.js: ASCII only and under 30KB')
sw = rd('sw.js'); m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 459, 'sw.js CACHE_NAME must be etel-v459 or newer')
if bad:
    print('FAIL check_courier_l3'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_courier_l3')
