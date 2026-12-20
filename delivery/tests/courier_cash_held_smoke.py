"""
ETEL Delivery -- "Cash you owe Etel" for the courier app (K6), over the real API.

    php -S 127.0.0.1:8765 -t . > /tmp/etel-php.log 2>&1 &
    python3 tests/courier_cash_held_smoke.py

Proves: a courier sees ONLY their own number (never another courier's), the number is collected - own pay - handed over,
it changes after an admin records a handover, a courier with no cash orders gets zeros, and a customer / no login is refused.
Needs the seeded demo admin. Throwaway database only.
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


def make_courier(label, n):
    etel_test_db.run_sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%' OR identifier LIKE 'upload:%'")
    phone = "+25197%d%s" % (n, TAIL)
    s, r = call("register", {"name": label + " " + SUFFIX, "phone": phone, "password": "testpass123", "role": "courier"})
    etel_test_db.run_sql("UPDATE couriers c JOIN users u ON u.id = c.user_id SET c.approval_status = 'approved' WHERE u.phone = '%s'" % phone)
    s, r = call("login", {"phone": phone, "password": "testpass123"})
    tok = (r.get("data") or {}).get("token")
    cid = sql1("SELECT c.id FROM couriers c JOIN users u ON u.id = c.user_id WHERE u.phone = '%s'" % phone)
    return phone, tok, int(cid) if cid else 0


def cash_order(code, courier_id, cust_id, total, fee, tip=0, pay="cash"):
    etel_test_db.run_sql("INSERT INTO orders (order_code, customer_id, courier_id, from_zone, to_zone, status, delivery_fee, courier_tip, fare_total, payment_method, placed_at, delivered_at) "
                         "VALUES ('%s', %d, %d, 'Stadium', 'Tabor', 'delivered', %s, %s, %s, '%s', NOW(), NOW())" % (code, cust_id, courier_id, fee, tip, total, pay))


def main():
    s, r = call("login", {"phone": "0900000000", "password": "admin1234"})
    admin = (r.get("data") or {}).get("token")
    if not admin:
        print("SKIP: no seeded admin"); return 0
    pa, ta, ca = make_courier("cashA", 1)
    pb, tb, cb = make_courier("cashB", 2)
    check("two couriers are ready", bool(ta and tb and ca and cb and ca != cb))
    etel_test_db.run_sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%'")
    pc = "+25196%s" % TAIL
    s, r = call("register", {"name": "cust " + SUFFIX, "phone": pc, "password": "testpass123", "role": "customer"})
    ctok = (r.get("data") or {}).get("token")
    cust = int(sql1("SELECT id FROM users WHERE phone = '%s'" % pc) or 0)
    etel_test_db.run_sql("ALTER TABLE orders ADD COLUMN IF NOT EXISTS courier_tip DECIMAL(10,2) NOT NULL DEFAULT 0")

    # a courier with no cash orders yet: zeros, not an error
    s, r = call("courier_get_cash_held", {}, ta)
    d = r.get("data") or {}
    check("the action exists and a courier with no cash orders gets zeros", s == 200 and r.get("success") and d.get("holding") == 0 and d.get("cash_orders") == 0, r)

    # courier A: two cash orders (total 365 fee 85 tip 15, total 200 fee 40) + one paid-by-app order that must not count
    cash_order("KSIX-A1-" + SUFFIX, ca, cust, 365, 85, 15)
    cash_order("KSIX-A2-" + SUFFIX, ca, cust, 200, 40)
    cash_order("KSIX-A3-" + SUFFIX, ca, cust, 999, 99, 0, pay="wallet")
    # courier B: one cash order of a very different size
    cash_order("KSIX-B1-" + SUFFIX, cb, cust, 1000, 100)

    s, r = call("courier_get_cash_held", {}, ta)
    d = r.get("data") or {}
    # collected 565, own pay (85+15)+40 = 140, holding 425
    check("courier A: collected 565, own pay 140, holding 425, 2 cash orders", d.get("collected") == 565 and d.get("own_earnings") == 140 and d.get("holding") == 425 and d.get("cash_orders") == 2, d)
    check("a paid-by-app order is not counted", d.get("collected") == 565, d)
    check("no handover yet", d.get("handed_over") == 0 and d.get("last_handover") in (None, ""), d)
    check("the answer has only the courier's own numbers (no other courier, no names, no phone)",
          set(d.keys()) <= {"cash_orders", "collected", "own_earnings", "handed_over", "holding", "last_handover", "last_cash_delivery"} and "couriers" not in d and "phone" not in d and "name" not in d, sorted(d.keys()))

    s, r = call("courier_get_cash_held", {}, tb)
    db = r.get("data") or {}
    check("courier B sees only B: collected 1000, own pay 100, holding 900", db.get("collected") == 1000 and db.get("own_earnings") == 100 and db.get("holding") == 900, db)
    check("courier B's number does not contain A's", db.get("holding") != d.get("holding"))

    # a courier cannot ask for somebody else's number
    s, r = call("courier_get_cash_held", {"courier_id": cb, "courier_code": "x"}, ta)
    dx = r.get("data") or {}
    check("asking for another courier_id still returns the caller's own number", dx.get("holding") == 425, dx)

    # staff record a handover: the number drops
    s, r = call("admin_cash_remit", {"courier_id": ca, "amount": 125, "note": "K6 test"}, admin)
    check("staff recorded ETB 125 from courier A", s == 200 and r.get("success"), r)
    s, r = call("courier_get_cash_held", {}, ta)
    d2 = r.get("data") or {}
    check("after the handover A's number is 300 and handed over is 125", d2.get("holding") == 300 and d2.get("handed_over") == 125 and bool(d2.get("last_handover")), d2)
    s, r = call("courier_get_cash_held", {}, tb)
    check("B's number did not change", (r.get("data") or {}).get("holding") == 900, r)

    # a customer and a visitor are refused
    s, r = call("courier_get_cash_held", {}, ctok)
    check("a customer is refused", s in (401, 403) or not r.get("success"), (s, r))
    s, r = call("courier_get_cash_held", {})
    check("no login is refused", s in (401, 403) or not r.get("success"), (s, r))

    etel_test_db.run_sql("DELETE FROM courier_cash_remittances WHERE note = 'K6 test'; DELETE FROM orders WHERE order_code LIKE 'KSIX-%-" + SUFFIX + "'")
    print("\n%d passed, %d failed" % (len(PASS), len(FAIL)))
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
