"""Courier rings only after the shop taps Start Preparing, 20 Dec 2026. ASCII only.
Guards the wiring in the PHP files (the behaviour itself is in delivery/tests/shop_first_test.php):
  - etel_dispatch_order returns early while the shop has not started (so creation, Chapa payment and the re-dispatch sweep all wait)
  - the shop's Start Preparing tap calls etel_dispatch_order
  - the courier job list, the heat map and courier_accept_order do not show or take a shop order the shop has not started
  - the shop gets reminders, the admin board flags a shop that does not start, packages are not affected
  - no money, fee, bonus or limit code is touched."""
import os

ROOT = __file__.rsplit('/delivery/tests/', 1)[0]
D = os.path.join(ROOT, 'delivery')
bad = []


def read(rel):
    p = os.path.join(D, rel)
    if not os.path.exists(p):
        bad.append('missing file: delivery/' + rel)
        return ''
    return open(p, encoding='utf-8', errors='replace').read()


lib = read('api/lib/shop_first.php')
disp = read('api/lib/order_dispatch.php')
sg = read('api/controllers/ServiceGiverController.php')
oc = read('api/controllers/OrderController.php')
offers = read('api/lib/courier_offers.php')
md = read('api/lib/manual_dispatch.php')
adm = read('js/admin-dispatch.js')


def need(txt, needle, why):
    if needle not in txt:
        bad.append(why)


need(lib, 'function etel_shop_first_blocks', 'shop_first.php: the rule function is missing')
need(lib, "'courier_after_shop'", 'shop_first.php: the admin on/off setting is missing')
need(lib, "order_kind === 'package'", 'shop_first.php: packages must not be blocked')
need(lib, 'function etel_shopwait_sweep', 'shop_first.php: the shop reminder sweep is missing')
need(lib, 'shop_wait_remind_min', 'shop_first.php: the reminder minutes are not a setting')
need(lib, 'INSERT IGNORE INTO shop_wait_reminders', 'shop_first.php: reminders must be sent once only')
for word in ('refund', 'wallet', 'bonus', 'fare_total =', 'cancel'):
    if word in lib.replace('Nothing is cancelled or refunded', ''):
        bad.append('shop_first.php must not touch money or cancel orders: found "' + word + '"')

need(disp, "asg_status", 'order_dispatch.php: the assignment status is not read')
need(disp, 'etel_shop_first_blocks($o[', 'order_dispatch.php: etel_dispatch_order does not wait for the shop')
i = disp.find('etel_shop_first_blocks($o[')
j = disp.find('etel_release_idle_couriers($pdo);')
if i < 0 or j < 0 or i > j:
    bad.append('order_dispatch.php: the shop check must come before any courier is looked for')

k = sg.find("case 'sg_update_order_status'")
seg = sg[k:k + 9000] if k >= 0 else ''
need(seg, 'etel_dispatch_order($pdo, $order_id)', 'ServiceGiverController: Start Preparing does not tell the couriers')

if oc.count('etel_shop_first_statuses($pdo)') < 2:
    bad.append('OrderController: the courier job list and the heat map must use etel_shop_first_statuses')
if "oa.status IN ('pending','preparing','assigned','accepted')" in oc:
    bad.append("OrderController: an old job-list condition still shows 'pending' shop orders")
need(oc, 'etel_shop_first_waiting($pdo, $order_id)', 'OrderController: courier_accept_order does not refuse an order the shop has not started')
need(oc, "(oa.id IS NULL AND o.order_kind = 'package')", 'OrderController: package jobs must stay in the job list')

need(offers, 'etel_shopwait_sweep', 'courier_offers.php: the shop reminder sweep is not hooked in')
need(md, "'shop_waiting'", 'manual_dispatch.php: the admin board does not know "shop_waiting"')
need(adm, 'shop_waiting', 'admin-dispatch.js: no label for "Shop has not started"')

ri = read('tests/ci/run_integration.sh')
need(ri, "'courier_after_shop', 0", 'run_integration.sh: the older smokes need the rule off for the run')
need(ri, 'tests/shop_first_smoke.py', 'run_integration.sh: shop_first_smoke.py is not run')
need(read('tests/shop_first_smoke.py'), 'Start Preparing', 'tests/shop_first_smoke.py is missing')
need(read('api/controllers/SystemResetController.php'), "'shop_wait_reminders'", 'SystemResetController: shop_wait_reminders must be in the wipe list')

sw = read('sw.js')
import re
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
if not m or int(m.group(1)) < 435:
    bad.append('sw.js: CACHE_NAME must be etel-v435 or higher')

for rel in ('api/lib/shop_first.php', 'api/lib/order_dispatch.php', 'api/lib/manual_dispatch.php', 'api/lib/courier_offers.php'):
    t = read(rel)
    if any(ord(c) > 127 for c in t):
        bad.append(rel + ': PHP must be ASCII only')
    if len(t.encode('utf-8')) > 30000:
        bad.append(rel + ': over about 30KB')

if bad:
    print('FAIL: %d problem(s)' % len(bad))
    for b in bad:
        print('  - ' + b)
    raise SystemExit(1)
print('OK: shop first, then courier is wired')
