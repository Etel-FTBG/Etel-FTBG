"""Guards the Admin Payments page (Phase 2, picture 5).

The new queue sits on top of #panel-telebirr; the old Payments hub (js/admin-payments-hub.js, #pay-hub) stays under "More details" and shows for the
Cash, Refunds, Payouts and Reports tabs. It must:
  - be linked in admin.html after the Drivers page (css and js, with ?v) and the service worker cache bumped
  - draw the five tabs, the "check your SMS" note, the check column, the gold Confirm and the Review dialog with a reason box
  - confirm only through the old guarded actions; reject and Mark as part paid only with a reason (part paid: server-side rules, order stays unpaid)
  - on the server: the two actions routed in boot.php, finance.view for looking, finance.manage for rejecting, the library only reads
  - follow the design rules: no emoji, no purple, no gradient, no glow; PHP ASCII only, files under 30KB; the smoke test runs in CI
"""
import os
import re
import sys

root = __file__.rsplit('/tests/', 1)[0]
bad = []


def read(p):
    path = os.path.join(root, p)
    if not os.path.exists(path):
        bad.append('missing file: ' + p)
        return ''
    with open(path, encoding='utf-8') as f:
        return f.read()


html = read('admin.html')
sw = read('sw.js')
js = read('js/admin-pay.js')
css = read('css/admin-pay.css')
lib = read('api/lib/admin_payments_page.php')
ctl = read('api/controllers/AdminPaymentsPageController.php')
boot = read('api/boot.php')
runner = read('tests/ci/run_integration.sh')

FILES = ('js/admin-pay.js', 'css/admin-pay.css', 'api/lib/admin_payments_page.php', 'api/controllers/AdminPaymentsPageController.php')
for p in FILES:
    path = os.path.join(root, p)
    if os.path.exists(path) and os.path.getsize(path) > 30 * 1024:
        bad.append(p + ' is over 30KB')
for p in FILES[2:]:
    path = os.path.join(root, p)
    if os.path.exists(path) and any(b > 127 for b in open(path, 'rb').read()):
        bad.append(p + ' must be ASCII only')


def pos(s):
    return html.find(s)


for need in ('css/admin-pay.css?v=', 'js/admin-pay.js?v='):
    if pos(need) < 0:
        bad.append('admin.html must link ' + need)
if pos('js/admin-pay.js?v=') < pos('js/admin-ord.js?v=') or pos('js/admin-pay.js?v=') < pos('js/admin-payments-hub.js?v='):
    bad.append('js/admin-pay.js must load after js/admin-ord.js and js/admin-payments-hub.js')
if pos('css/admin-pay.css?v=') < pos('css/admin-ord-po.css?v='):
    bad.append('css/admin-pay.css must load after css/admin-ord.css and css/admin-ord-po.css')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
if not m or int(m.group(1)) < 375:
    bad.append('sw.js CACHE_NAME must be etel-v375 or later (Payments page added)')

# ---------- the page ----------
for need in ("'Payments to confirm'", "'Cash to collect'", "'Refunds'", "'Payouts'", "'Reports'", 'Check your bank or Telebirr SMS before you confirm', 'was never used before',
             'Customer says, ETB', 'Order total, ETB', "'Matches'", "'Amount low'", "'Ref. used before'", 'This payment does not match', 'Why are you deciding this? (saved in the history)',
             'Reject payment', 'Confirm payment', 'Missing, ETB', 'payp-more', 'pay-hub', 'admin_payments_page', 'admin_payment_reject', 'admin_confirm_bank_payment',
             'admin_confirm_telebirr_payment', 'trSel', "'Escape'", 'aria-modal'):
    if need not in js:
        bad.append('js/admin-pay.js is missing: ' + need)
if 'ordp-btn main' not in js:
    bad.append('"Confirm" must be the gold main button')
for need in ('Mark as part paid', 'admin_payment_part_paid', 'data-pay-part', 'can_part', 'Still due'):
    if need not in js:
        bad.append('js/admin-pay.js is missing: ' + need)
if re.search(r'commission|fee_pct|platform_fee', js, re.I):
    bad.append('js/admin-pay.js must not show commission or fee')
SAFE = re.compile(r"(?:esc|fmt|pill|etb|mask|waitText|whenText)\([^()]*(?:\([^()]*\)[^()]*)*\)")
for ln in js.split('\n'):
    if 'innerHTML' not in ln and "'<" not in ln:
        continue
    rest = SAFE.sub('', ln)
    rest = re.sub(r"\bif \([^)]*\)", '', rest)
    rest = re.sub(r"\(?[A-Za-z]\.[a-z_]+ \?", '', rest)
    for m2 in re.finditer(r"\b(r\.method|r\.order_code|r\.customer|r\.reference|r\.phone|rb\.order_code|rb\.who|a\.msg|S\.derr)\b", rest):
        bad.append('js/admin-pay.js puts ' + m2.group(1) + ' into HTML without esc(): ' + ln.strip()[:80])

# ---------- the server ----------
for a in ('admin_payments_page', 'admin_payment_reject', 'admin_payment_part_paid'):
    if "case '" + a + "'" not in boot:
        bad.append('api/boot.php does not route ' + a)
    if "case '" + a + "'" not in ctl:
        bad.append('controller is missing ' + a)
if 'AdminPaymentsPageController.php' not in boot:
    bad.append('api/boot.php must require AdminPaymentsPageController.php')
if "'finance.view'" not in ctl or "'finance.manage'" not in ctl:
    bad.append('looking needs finance.view and rejecting needs finance.manage')
if 'strlen($reason) < 3' not in ctl or "status='pending'" not in ctl:
    bad.append('a rejection needs a reason and only works on a payment that is still pending')
if re.search(r"\b(INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|REPLACE\s+INTO|ALTER\s+TABLE|DROP\s+TABLE)", lib, re.I):
    bad.append('api/lib/admin_payments_page.php must only read')
if re.search(r"payment_status\s*=", ctl, re.I) or re.search(r"UPDATE orders SET (?!paid_amount)", ctl):
    bad.append('the Payments controller must never mark an order paid: it may only add to orders.paid_amount; confirming stays in the old guarded actions')
for need in ('FOR UPDATE', 'etel_pp_ref_before', 'etel_mp_due', 'strlen($reason) < 3', 'etel_mp_ensure_paid_amount'):
    if need not in ctl:
        bad.append('admin_payment_part_paid is missing: ' + need)
guard = read('api/lib/manual_pay_guard.php')
for need in ('etel_mp_due', 'paid_amount', 'still due'):
    if need not in guard:
        bad.append('api/lib/manual_pay_guard.php must compare a payment with what is still due: ' + need)
if 'TIMESTAMPDIFF' not in lib:
    bad.append('waiting minutes must be counted by the database clock (PHP and database time zones can differ)')

# ---------- design rules ----------
for name, src in (('js/admin-pay.js', js), ('css/admin-pay.css', css)):
    if re.search(r'[\U0001F300-\U0001FAFF☀-➿]', src):
        bad.append(name + ' has an emoji')
    if re.search(r'gradient|purple|violet', src, re.I):
        bad.append(name + ' has a gradient or purple')
    if re.search(r'text-shadow\s*:(?!\s*none)[^;]+;', src):
        bad.append(name + ' has a glow')
for m3 in re.finditer(r'font(?:-size)?\s*:[^;]*?\b(\d+)px', css):
    if int(m3.group(1)) < 13 and 'var(--fs' not in m3.group(0):
        bad.append('css/admin-pay.css has text under 13px: ' + m3.group(0))

# ---------- the smoke test runs in CI ----------
if 'admin_payments_smoke.py' not in runner:
    bad.append('tests/ci/run_integration.sh must run tests/admin_payments_smoke.py')

if bad:
    print('check_admin_payments: FAILED')
    for b in bad:
        print('  - ' + b)
    sys.exit(1)
print('check_admin_payments: ok')
