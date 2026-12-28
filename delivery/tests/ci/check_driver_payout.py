#!/usr/bin/env python3
"""Driver cash-out requests to Telebirr / bank (28 Dec 2026). Code guard. Real proofs: tests/driver_payout_req_smoke.py (real server + database, integration job),
tests/ui_driver_payout.js (driver sheet) and tests/ui_admin_payouts.js (admin tab), both browser tests run by hand.
Fails on the old code: no request table or actions, the Money row opens a browser prompt() that can only pay the Etel Pay wallet, no staff list."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
def raw(p):
    with open(os.path.join(D, p), 'rb') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
for p in ('api/lib/driver_payout_req.php', 'api/controllers/DriverPayoutReqController.php'):
    b = raw(p); need(not re.search(rb'[^\x00-\x7f]', b) and len(b) < 30000, p + ': ASCII only and under 30KB')
lib = rd('api/lib/driver_payout_req.php'); ctl = rd('api/controllers/DriverPayoutReqController.php'); boot = rd('api/boot.php')
for k in ('CREATE TABLE IF NOT EXISTS driver_payout_requests', "status = 'requested'", 'FOR UPDATE', 'total_paid_out + ?', 'GREATEST(0, total_paid_out - ?)', "'telebirr'", "'cbe'", "'abyssinia'", 'driver_payout_min', 'beginTransaction'):
    need(k in lib, 'driver_payout_req.php must have ' + k)
need(lib.index('CREATE TABLE') < lib.index('beginTransaction'), 'driver_payout_req.php: the CREATE TABLE (DDL) must run before the transaction')
need(lib.count('CREATE TABLE IF NOT EXISTS') == 1, 'driver_payout_req.php: DDL only in dpr_ensure')
for k in ('driver_payout_options', 'driver_payout_request', 'driver_payout_cancel', 'admin_payout_list', 'admin_payout_decide', "etel_require_ride_pay($pdo, 'finance.manage', 'rides.manage')", "etel_require_ride_pay($pdo, 'finance.view', 'rides.view')", 'rate_limit_check', 'onboarded', 'Enter the transfer reference', 'Write a short reason'):
    need(k in ctl, 'DriverPayoutReqController.php must have ' + k)
need("case 'admin_payout_decide':" in boot and 'DriverPayoutReqController.php' in boot and "case 'driver_payout_request':" in boot, 'boot.php must route the five payout actions to DriverPayoutReqController.php')
js = rd('js/driver-payout.js'); css = rd('css/driver-payout.css'); idx = rd('driver/index.html'); mon = rd('js/driver-money.js')
for k in ('driver_payout_options', 'driver_payout_request', 'driver_payout_cancel', 'driver_cashout', "'dialog'", 'aria-modal', 'role="radiogroup"', 'etelOpenPayout', 'openCashoutModal', 'Escape', '\\u'):
    need(k in js, 'driver-payout.js must have ' + k)
need('%' not in js, 'driver-payout.js: no percent character')
need(not re.search(r'[^\x00-\x7f]', js), 'driver-payout.js: non-ASCII only as \\uXXXX')
need('\\\\u' not in js, 'driver-payout.js: a doubled backslash before u would print the escape as text')
jsc = re.sub(r'/\*.*?\*/', '', js, flags=re.S)
need('prompt(' not in jsc and 'confirm(' not in jsc, 'driver-payout.js: no browser prompt or confirm')
cssc = re.sub(r'/\*.*?\*/', '', css, flags=re.S).lower()
need('gradient' not in cssc and '#ff0000' not in cssc and not re.search(r'\bred\b', cssc), 'driver-payout.css: flat, and no red')
need('driver-payout.css?v=1' in idx and 'driver-payout.js?v=1' in idx and idx.index('driver-payout.js') > idx.index('driver-money.js'), 'driver/index.html must load driver-payout.css?v=1 and driver-payout.js?v=1 after driver-money.js')
need('driver-money.js?v=3' in idx and 'etelOpenPayout' in mon, 'driver-money.js?v=3 must open the new sheet (etelOpenPayout) first')
adm = rd('js/admin-ride-payments.js')
for k in ("['cashouts', 'Cash-outs']", 'admin_payout_list', 'admin_payout_decide', 'data-pay=', 'data-nopay=', "reason: 'Transfer reference', required: true", "reason: 'Reason for rejecting', required: true"):
    need(k in adm, 'admin-ride-payments.js must have ' + k)
need('admin-ride-payments.js?v=4' in rd('admin.html'), 'admin.html must load admin-ride-payments.js?v=4')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", rd('sw.js')); need(m and int(m.group(1)) >= 464, 'sw.js CACHE_NAME must be etel-v464 or higher')
for k in ('Request cash-out', 'Where should we send it?', 'Paid by the office'):
    need(k in rd('i18n/om.js'), 'i18n/om.js lacks "%s" (run tools/i18n/build_langs.py)' % k)
if bad:
    print('check_driver_payout: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_driver_payout: OK')
