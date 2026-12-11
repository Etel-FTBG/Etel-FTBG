"""
ETEL Delivery -- audit item C1: Bank and Telebirr manual payments must not mark an order paid by mistake.

Before: admin "confirm" set orders.payment_status='paid' whatever amount the customer typed, the same bank
reference could be used again, and the admin lists did not show the order total.

Now: (1) an amount below the order total is refused when the customer sends it AND when the admin confirms
(rows made before the fix may exist), (2) a bank reference can be used once (spaces, dashes and letter case do not
make a new reference), (3) nothing can be confirmed for an order that is already paid, (4) the admin lists show the
order total and say when the amount is too low.

Runs against a real boot.php, like auditor_findings_smoke.py:

    php -S 127.0.0.1:8765 -t . > /tmp/etel-php.log 2>&1 &
    python3 tests/manual_pay_guard_smoke.py

Needs the seeded demo admin and require_admin_2fa = 0 (run_integration.sh sets it). Creates real rows: throwaway
database only.
"""
import json
import sys
import time
import urllib.error
import urllib.request

import etel_test_db

API_URL = "http://127.0.0.1:8765/api/boot.php"
SUFFIX = int(time.time())
PASS, FAIL = [], []


def call(action, body=None, token=None):
    body = dict(body or {})
    body["action"] = action
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(API_URL, data=json.dumps(body).encode("utf-8"), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=20) as f:
            status, raw = f.status, f.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        status, raw = e.code, e.read().decode("utf-8", "replace")
    try:
        return status, json.loads(raw)
    except Exception:
        return status, {"success": False, "message": "(non-JSON body) " + raw[:80]}


def check(name, cond, detail=""):
    (PASS if cond else FAIL).append(name)
    print(("  OK   " if cond else "  FAIL ") + name + ("" if cond else "  " + str(detail)))


def sql(q):
    ok, err = etel_test_db.run_sql(q)
    if not ok:
        print("  (sql problem: %s)" % err)
    return ok


def one(q):
    ok, out, err = etel_test_db.query_text(q)
    return out.strip() if ok else ""


def make_order(uid, method, total, pay_status="pending"):
    code = "MPG%d%d" % (SUFFIX % 100000, make_order.n)
    make_order.n += 1
    sql("INSERT INTO orders (order_code, customer_id, from_zone, to_zone, payment_method, payment_status, fare_total, status, placed_at) "
        "VALUES ('%s', %d, 'Tabor', 'Mehal Ketema', '%s', '%s', %s, 'pending', NOW())" % (code, uid, method, pay_status, total))
    return int(one("SELECT id FROM orders WHERE order_code='%s'" % code) or 0)


make_order.n = 0


def pay_status(oid):
    return one("SELECT payment_status FROM orders WHERE id=%d" % oid)


def main():
    s, r = call("login", {"phone": "0900000000", "password": "admin1234"})
    admin = (r.get("data") or {}).get("token")
    if not admin:
        print("  SKIP no seeded demo admin (or two-step is on); see the header")
        return 0
    # Other smokes build phones from the clock too and run just before this one: shift ours by about 46 days so they never meet.
    base = (SUFFIX + 4000000) % 9000000 + 1000000
    s, r = call("register", {"name": "Pay Guard Customer", "phone": "09%08d" % base, "password": "testpass123", "role": "customer"})
    cust = (r.get("data") or {}).get("token")
    uid = (r.get("data") or {}).get("user_id")
    if not (cust and uid):
        check("a customer account exists", False, r)
        return 1
    uid = int(uid)

    print("1. Bank transfer: amount")
    o1 = make_order(uid, "cbe", 300)
    s, r = call("confirm_bank_payment", {"order_id": o1, "bank": "cbe", "amount": 100, "reference_no": "LOW%d" % SUFFIX}, token=cust)
    check("a bank amount below the order total is refused when the customer sends it", r.get("success") is False and s in (400, 409, 422), (s, r))
    # a row made before the fix: pending, amount too low
    sql("INSERT INTO bank_payments (user_id, order_id, bank, amount, reference_no, status) VALUES (%d, %d, 'cbe', 100, 'OLDLOW%d', 'pending')" % (uid, o1, SUFFIX))
    pid_low = int(one("SELECT id FROM bank_payments WHERE reference_no='OLDLOW%d'" % SUFFIX) or 0)
    s, r = call("admin_confirm_bank_payment", {"payment_id": pid_low, "decision": "confirm"}, token=admin)
    check("the admin cannot confirm a bank amount below the order total", r.get("success") is False and s in (400, 409, 422), (s, r))
    check("...and the order is still not paid", pay_status(o1) != "paid", pay_status(o1))
    s, r = call("admin_confirm_bank_payment", {"payment_id": pid_low, "decision": "reject"}, token=admin)
    check("the admin can still reject the low row", r.get("success") is True, (s, r))

    print("2. Bank transfer: the right amount, and the admin list")
    ref = "FT%d" % SUFFIX
    s, r = call("confirm_bank_payment", {"order_id": o1, "bank": "cbe", "amount": 300, "reference_no": ref}, token=cust)
    check("the full amount is accepted", r.get("success") is True, (s, r))
    pid_ok = (r.get("data") or {}).get("payment_id")
    s, r = call("admin_list_bank_payments", {}, token=admin)
    rows = (r.get("data") or {}).get("payments") or []
    mine = [x for x in rows if str(x.get("id")) == str(pid_ok)]
    check("the admin list shows the order total", bool(mine) and float(mine[0].get("order_total", -1)) == 300.0, mine)
    s, r = call("admin_confirm_bank_payment", {"payment_id": pid_ok, "decision": "confirm"}, token=admin)
    check("the admin can confirm the full amount", r.get("success") is True, (s, r))
    check("...and the order is paid", pay_status(o1) == "paid", pay_status(o1))

    print("3. Bank transfer: the same reference twice")
    o2 = make_order(uid, "cbe", 200)
    for variant in (ref, " " + ref.lower() + " ", ref[:2] + "-" + ref[2:]):
        s, r = call("confirm_bank_payment", {"order_id": o2, "bank": "cbe", "amount": 200, "reference_no": variant}, token=cust)
        check("the used reference %r is refused for another order" % variant, r.get("success") is False and s in (400, 409), (s, r))
    sql("INSERT INTO bank_payments (user_id, order_id, bank, amount, reference_no, status) VALUES (%d, %d, 'cbe', 200, '%s', 'pending')" % (uid, o2, ref.lower()))
    pid_dup = int(one("SELECT MAX(id) FROM bank_payments WHERE order_id=%d" % o2) or 0)
    s, r = call("admin_confirm_bank_payment", {"payment_id": pid_dup, "decision": "confirm"}, token=admin)
    check("the admin cannot confirm a row whose reference was already verified", r.get("success") is False and s in (400, 409), (s, r))
    check("...and the second order is not paid", pay_status(o2) != "paid", pay_status(o2))
    s, r = call("confirm_bank_payment", {"order_id": o2, "bank": "cbe", "amount": 200, "reference_no": "NEW%d" % SUFFIX}, token=cust)
    check("a new reference for the second order is accepted", r.get("success") is True, (s, r))

    print("4. Order already paid")
    o3 = make_order(uid, "cbe", 150, "paid")
    s, r = call("confirm_bank_payment", {"order_id": o3, "bank": "cbe", "amount": 150, "reference_no": "PAID%d" % SUFFIX}, token=cust)
    check("a payment cannot be sent for an order that is already paid", r.get("success") is False and s in (400, 409), (s, r))
    sql("INSERT INTO bank_payments (user_id, order_id, bank, amount, reference_no, status) VALUES (%d, %d, 'cbe', 150, 'PAIDROW%d', 'pending')" % (uid, o3, SUFFIX))
    pid_paid = int(one("SELECT id FROM bank_payments WHERE reference_no='PAIDROW%d'" % SUFFIX) or 0)
    s, r = call("admin_confirm_bank_payment", {"payment_id": pid_paid, "decision": "confirm"}, token=admin)
    check("the admin cannot confirm a payment for an order that is already paid", r.get("success") is False and s in (400, 409), (s, r))
    check("...the row stays pending", one("SELECT status FROM bank_payments WHERE id=%d" % pid_paid) == "pending", one("SELECT status FROM bank_payments WHERE id=%d" % pid_paid))

    print("5. Telebirr")
    o4 = make_order(uid, "telebirr", 300)
    s, r = call("initiate_telebirr_payment", {"order_id": o4, "amount": 100, "phone": "+251911000099"}, token=cust)
    check("a Telebirr amount below the order total is refused", r.get("success") is False and s in (400, 409, 422), (s, r))
    sql("INSERT INTO telebirr_payments (user_id, order_id, amount, currency, phone, merchant_transaction_id, status) VALUES (%d, %d, 100, 'ETB', '+251911000099', 'OLD%d', 'pending')" % (uid, o4, SUFFIX))
    tid_low = int(one("SELECT id FROM telebirr_payments WHERE merchant_transaction_id='OLD%d'" % SUFFIX) or 0)
    s, r = call("admin_confirm_telebirr_payment", {"payment_id": tid_low, "decision": "confirm"}, token=admin)
    check("the admin cannot confirm a Telebirr amount below the order total", r.get("success") is False and s in (400, 409, 422), (s, r))
    check("...and the order is still not paid", pay_status(o4) != "paid", pay_status(o4))
    s, r = call("initiate_telebirr_payment", {"order_id": o4, "amount": 350, "phone": "+251911000099"}, token=cust)
    check("paying a little more than the total is accepted", r.get("success") is True, (s, r))
    tid_ok = (r.get("data") or {}).get("payment_id")
    s, r = call("admin_list_telebirr_payments", {}, token=admin)
    rows = (r.get("data") or {}).get("payments") or []
    mine = [x for x in rows if str(x.get("id")) == str(tid_ok)]
    check("the Telebirr list shows the order total", bool(mine) and float(mine[0].get("order_total", -1)) == 300.0, mine)
    s, r = call("admin_confirm_telebirr_payment", {"payment_id": tid_ok, "decision": "confirm"}, token=admin)
    check("the admin can confirm the full Telebirr amount", r.get("success") is True, (s, r))
    check("...and the order is paid", pay_status(o4) == "paid", pay_status(o4))
    s, r = call("initiate_telebirr_payment", {"order_id": o4, "amount": 350, "phone": "+251911000099"}, token=cust)
    check("no Telebirr payment can be started for a paid order", r.get("success") is False and s in (400, 409), (s, r))

    print("\n%d passed, %d failed" % (len(PASS), len(FAIL)))
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
