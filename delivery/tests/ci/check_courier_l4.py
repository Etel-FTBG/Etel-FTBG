#!/usr/bin/env python3
"""Courier L4 (Problem button): code guard. Real proofs: tests/courier_problem_smoke.py (server, throwaway database) and tests/ui_courier_l4.js (Playwright).
Server: new action courier_report_problem saves into the EXISTING order_issues table (admin sees it in Order issues and the notification centre). Nothing about the order changes.
Fails on the old code: no action, no whitelist/throttle entry, no Problem button, no sheet, files not loaded."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
oc = rd('api/controllers/OrderController.php')
blk = oc.split("case 'courier_report_problem'", 1)[1].split("case 'courier_get_available_orders'", 1)[0] if "case 'courier_report_problem'" in oc else ''
need(bool(blk), 'OrderController.php: case courier_report_problem is missing')
need('require_courier($pdo)' in blk, 'courier_report_problem: couriers only')
need("courier_id = ? AND status IN ('assigned','picked_up','in_transit')" in blk, 'courier_report_problem: only the courier of an order that is in progress')
need('INSERT INTO order_issues' in blk and 'UPDATE orders' not in blk and 'courier_id = NULL' not in blk, 'courier_report_problem: saves to order_issues and never changes the order')
for k in ('shop_closed', 'no_answer', 'wrong_address', 'accident'):
    need("'" + k + "'" in blk, 'courier_report_problem: problem type ' + k)
need('INTERVAL 10 MINUTE' in blk, 'courier_report_problem: the same problem twice in 10 minutes is saved once')
need(all(len(m.group(1)) <= 30 for m in re.finditer(r"array\('(courier: [a-z /]+)'", blk)), 'courier_report_problem: category must fit VARCHAR(30)')
boot = rd('api/boot.php')
need("case 'courier_report_problem': case 'courier_get_demand'" in boot, "boot.php: courier_report_problem must be routed to OrderController")
need("'courier_report_problem' => array(" in boot, 'boot.php: courier_report_problem needs a throttle')
need('courier_problem_smoke.py' in rd('tests/ci/run_integration.sh'), 'run_integration.sh must run tests/courier_problem_smoke.py')
js, css = rd('js/courier-l4.js'), rd('css/courier-l4.css')
need("courier_report_problem" in js and 'l4-btn' in js and 'l4-sheet' in js and "data-l4" in js, 'courier-l4.js: Problem button, sheet and the report call')
for k in ('shop_closed', 'no_answer', 'wrong_address', 'accident'):
    need("'" + k + "'" in js, 'courier-l4.js: ' + k)
need('Send report' in js and 'You keep your order' in js, 'courier-l4.js: Send report and the keep-your-order note')
need('max-width: 899px' in css and 'min-width: 900px' in css, 'courier-l4.css: phones only')
need('gradient' not in css and 'font-size: 12px' not in css and 'font-size: 11px' not in css, 'courier-l4.css: flat colours, nothing under 13px')
for n, t in (('courier-l4.js', js), ('courier-l4.css', css)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
for pg in ('courier/index.html', 'courier/courier-index.html'):
    h = rd(pg)
    need('courier-l4.css?v=' in h and 'courier-l4.js?v=' in h, pg + ' must load courier-l4.css and courier-l4.js')
    need(h.find('courier-k10.js') < h.find('courier-l4.js'), pg + ': courier-l4.js loads after courier-k10.js')
sw = rd('sw.js'); m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 460, 'sw.js CACHE_NAME must be etel-v460 or newer')
if bad:
    print('FAIL check_courier_l4'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_courier_l4')
