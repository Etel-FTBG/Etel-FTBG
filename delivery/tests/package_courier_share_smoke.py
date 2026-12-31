"""
ETEL Delivery -- package orders pay the courier the SAME share as food orders (the company keeps dfee_company_pct, default 40; the courier gets the rest, 60),
over the real API.

    php -S 127.0.0.1:8765 -t . > /tmp/etel-php.log 2>&1 &
    python3 tests/package_courier_share_smoke.py

Proves: a new package order saves the courier's share (orders.courier_pay and a note) the way a food order does; the share follows the admin's company percent;
with the delivery-fee switch off nothing is saved (as before); the courier's own list shows the share as the pay and the customer's price as base_delivery_fee;
an old package order without a saved share still pays the full price. Throwaway database only.
"""
import json
import random
import sys
import time
import urllib.error
import urllib.request

import etel_test_db

API_URL = "http://127.0.0.1:8765/api/boot.php"
SUFFIX = str(int(time.time()))
TAIL = "%06d" % random.randint(0, 999999)
BOOK = {"pickup": {"address": "Tabor, Hawassa", "zone": "Tabor"}, "drop": {"address": "University gate", "zone": "University"}, "size": "small", "weight_kg": 1, "vehicle_class": "moto", "description": "Books", "recipient_name": "Rita", "recipient_phone": "0911223344", "ack_prohibited": True, "payment_method": "cash"}
PASS, FAIL = [], []


def call(action, body=None, token=None, query=""):
    body = dict(body or {})
    body["action"] = action
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(API_URL + query, data=json.dumps(body).encode("utf-8"), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=20) as f:
            return f.status, json.loads(f.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode("utf-8"))
        except Exception:
            return e.code, {"success": False, "message": "(non-JSON)"}


def check(name, cond, detail=""):
    (PASS if cond else FAIL).append(name)
    print(("  OK   " if cond else "  FAIL ") + name + ("" if cond else "  " + str(detail)))


def sql1(q):
    ok, out, _ = etel_test_db.query_text(q)
    return out.strip().split("\n")[-1] if ok and out.strip() else ""


def make(label, role, n):
    etel_test_db.run_sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%' OR identifier LIKE 'upload:%'")
    phone = "+25198%d%s" % (n, TAIL)
    call("register", {"name": label + " " + SUFFIX, "phone": phone, "password": "testpass123", "role": role})
    if role == "courier":
        etel_test_db.run_sql("UPDATE couriers c JOIN users u ON u.id = c.user_id SET c.approval_status = 'approved' WHERE u.phone = '%s'" % phone)
    s, r = call("login", {"phone": phone, "password": "testpass123"})
    uid = int(sql1("SELECT id FROM users WHERE phone = '%s'" % phone) or 0)
    return phone, (r.get("data") or {}).get("token"), uid


def num(x, d=-1.0):
    try:
        return float(x)
    except Exception:
        return d


def rule(k, v):
    etel_test_db.run_sql("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('%s', '%s', 'CI') ON DUPLICATE KEY UPDATE rule_value = '%s'" % (k, v, v))


def book(token):
    s, r = call("customer_package_create", BOOK, token)
    d = r.get("data") or {}
    oid = int(d.get("order_id") or 0)
    return oid, d


def main():
    s, r = call("login", {"phone": "0900000000", "password": "admin1234"})
    if not (r.get("data") or {}).get("token"):
        print("SKIP: no seeded admin"); return 0
    pc, tc, uc = make("pkgshareC", "customer", 1)
    pa, ta, ua = make("pkgshareA", "courier", 2)
    ca = int(sql1("SELECT id FROM couriers WHERE user_id = %d" % ua) or 0)
    check("a customer and a courier are ready", bool(tc and ta and ca))
    rule("dfee_enabled", "1"); rule("dfee_company_pct", "40")
    # the package price list: moto 60 + 12/km, min 80 (default seed); whatever the price is, the share must be 60% of it
    oid, d = book(tc)
    fee = float(sql1("SELECT delivery_fee FROM orders WHERE id = %d" % oid) or 0)
    pay = sql1("SELECT courier_pay FROM orders WHERE id = %d" % oid)
    note = sql1("SELECT courier_pay_note FROM orders WHERE id = %d" % oid)
    check("a package is booked with a price", oid > 0 and fee > 0, d)
    check("the courier's share is saved: 60% of the customer's price", abs(num(pay) - round(fee * 0.6)) < 0.01, (fee, pay))
    check("the note says courier 60%, company 40%", "courier 60%" in note and "company 40%" in note, note)

    rule("dfee_company_pct", "30")
    oid2, _ = book(tc)
    fee2 = float(sql1("SELECT delivery_fee FROM orders WHERE id = %d" % oid2) or 0)
    pay2 = sql1("SELECT courier_pay FROM orders WHERE id = %d" % oid2)
    check("the share follows the admin's company percent (30 -> courier 70%)", abs(num(pay2) - round(fee2 * 0.7)) < 0.01, (fee2, pay2))
    check("the first package keeps its own share (settings never rewrite an order)", sql1("SELECT courier_pay FROM orders WHERE id = %d" % oid) == pay)

    rule("dfee_enabled", "0"); rule("dfee_company_pct", "40")
    oid3, _ = book(tc)
    check("with the delivery-fee switch off, no share is saved (the full price applies, as before)", oid3 > 0 and sql1("SELECT courier_pay IS NULL FROM orders WHERE id = %d" % oid3) == "1")
    rule("dfee_enabled", "1")

    # the courier's own list: the share is the pay, the customer's price stays visible as base_delivery_fee
    etel_test_db.run_sql("UPDATE orders SET courier_id = %d, status = 'assigned', courier_accepted_at = NOW() + INTERVAL 1 DAY WHERE id IN (%d, %d)" % (ca, oid, oid3))
    s, r = call("courier_get_my_orders", {}, ta)
    rows = {int(o["id"]): o for o in ((r.get("data") or {}).get("orders") or [])}
    o1, o3 = rows.get(oid, {}), rows.get(oid3, {})
    check("the courier's list shows the share as the pay", abs(num(o1.get("courier_pay")) - num(pay)) < 0.01 and abs(num(o1.get("delivery_fee")) - num(pay)) < 0.01 and num(pay) > 0, o1.get("courier_pay"))
    check("the customer's price is still there as base_delivery_fee", abs(num(o1.get("base_delivery_fee")) - fee) < 0.01, o1.get("base_delivery_fee"))
    check("an order without a saved share still pays the full price", abs(num(o3.get("courier_pay")) - num(o3.get("base_delivery_fee"), -2.0)) < 0.01 and num(o3.get("courier_pay"), 0) > 0, (o3.get("courier_pay"), o3.get("base_delivery_fee")))

    etel_test_db.run_sql("DELETE FROM orders WHERE id IN (%d, %d, %d)" % (oid, oid2, oid3))
    print("\n%d passed, %d failed" % (len(PASS), len(FAIL)))
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
