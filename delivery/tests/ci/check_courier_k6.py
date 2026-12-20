#!/usr/bin/env python3
"""Courier app K6 (Cash you owe Etel): code guard. Real proofs: tests/courier_cash_held_smoke.py (server, throwaway database) and tests/ui_courier_k6.js (Playwright).
Fails on the old code: no courier_get_cash_held action, the id could come from the request, no courier-k6 files, a limit or block, the food total shown as pay."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
ctl, lib, boot = rd('api/controllers/MoneyLedgerController.php'), rd('api/lib/money_ledger.php'), rd('api/boot.php')
need("case 'courier_get_cash_held'" in ctl, 'MoneyLedgerController: courier_get_cash_held case')
blk = ctl.split("case 'courier_get_cash_held'", 1)[1].split("case 'admin_cash_remit'", 1)[0] if "case 'courier_get_cash_held'" in ctl else ''
need('require_courier($pdo)' in blk, 'courier_get_cash_held must need a logged-in courier (require_courier)')
need("$courier['id']" in blk and '$body' not in blk and '$_GET' not in blk and '$_POST' not in blk, 'courier_get_cash_held: the courier id must come from the login, never from the request')
need("case 'courier_get_cash_held'" in boot.split("MoneyLedgerController.php", 1)[0][-400:], 'boot.php must route courier_get_cash_held to MoneyLedgerController')
need('function etel_courier_cash_held' in lib and 'only_courier_id' in lib, 'money_ledger.php: etel_courier_cash_held reuses the report maths for one courier')
need(not re.search(r"INSERT|UPDATE|DELETE", blk), 'courier_get_cash_held is read-only')
need('courier_cash_held_smoke.py' in rd('tests/ci/run_integration.sh'), 'run_integration.sh must run tests/courier_cash_held_smoke.py')
css, js, sw = rd('css/courier-k6.css'), rd('js/courier-k6.js'), rd('sw.js')
for page in ('courier/index.html', 'courier/courier-index.html'):
    t = rd(page)
    need('courier-k6.css?v=1' in t and 'courier-k6.js?v=1' in t, page + ' must load courier-k6.css and courier-k6.js')
    need(t.index('courier-k5.js') < t.index('courier-k6.js'), page + ': courier-k6 must load after courier-k5')
for s in ('courier_get_cash_held', 'k6-cash', 'k6-owe', 'How to pay', 'Hand the cash to the Etel office', 'data-k5cash', 'etel_k6_cash'):
    need(s in js, 'courier-k6.js: ' + s)
need(not re.search(r'limit|block|pause|suspend', re.sub(r'(?s)/\*.*?\*/', '', js), re.I), 'courier-k6.js: no limit and no blocking (needs the owner decision first)')
need('fare_total' not in js, 'courier-k6.js: never shows the order total as pay')
need('confirm(' not in js and 'onclick=' not in js, 'no confirm() and no inline handlers')
need('@media (max-width: 899px)' in css and css.count('html[data-k6]') > 15, 'courier-k6.css: phones only, rules start with html[data-k6]')
need(not re.search(r'gradient|glow', css), 'courier-k6.css: no gradient or glow')
for n, t in (('courier-k6.css', css), ('courier-k6.js', js), ('money_ledger.php', lib), ('MoneyLedgerController.php', ctl)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
    if n.startswith('courier-k6'): need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), n + ': nothing under 13px')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 440, 'sw.js CACHE_NAME must be etel-v440 or newer')
if bad:
    print('FAIL check_courier_k6'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_courier_k6')
