"""
ETEL Delivery -- the courier's own order list carries the shop's phone (for "Call shop") and the time the courier accepted (for the trip time), over the real API.

    php -S 127.0.0.1:8765 -t . > /tmp/etel-php.log 2>&1 &
    python3 tests/courier_shop_phone_smoke.py

Proves: the shop phone is given ONLY for the courier's own order that is still in progress (assigned / picked up / in transit), never for a delivered
order, never to another courier, never on the list of jobs open to everyone; courier_accepted_at comes with the courier's own orders.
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


def main():
    s, r = call("login", {"phone": "0900000000", "password": "admin1234"})
    if not (r.get("data") or {}).get("token"):
        print("SKIP: no seeded admin"); return 0
    pa, ta, ua = make("shopfoneA", "courier", 1)
    pb, tb, ub = make("shopfoneB", "courier", 2)
    pc, tc, uc = make("shopfoneC", "customer", 3)
    ps, ts, us = make("shopfoneS", "customer", 4)
    ca = int(sql1("SELECT id FROM couriers WHERE user_id = %d" % ua) or 0)
    check("two couriers, a customer and a shop owner are ready", bool(ta and tb and tc and ca and uc and us))
    etel_test_db.run_sql("INSERT INTO service_givers (user_id, service_giver_code, business_name, zone, address, status) VALUES (%d, 'SP%s', 'Phone Kitchen', 'Mehal Ketema', 'Piassa', 'approved')" % (us, TAIL[:6]))
    sg = int(sql1("SELECT id FROM service_givers WHERE user_id = %d" % us) or 0)
    codes = {}
    for key, status in (("act", "assigned"), ("way", "in_transit"), ("done", "delivered")):
        code = "SPH-%s-%s" % (key, SUFFIX)
        codes[key] = code
        etel_test_db.run_sql("INSERT INTO orders (order_code, customer_id, courier_id, from_zone, to_zone, status, delivery_fee, fare_total, payment_method, placed_at, courier_accepted_at, delivered_at) "
                             "VALUES ('%s', %d, %d, 'Mehal Ketema', 'Tabor', '%s', 60, 200, 'cash', NOW() - INTERVAL 40 MINUTE, %s, %s)"
                             % (code, uc, ca, status, "NOW() + INTERVAL 1 DAY" if status == "assigned" else "NOW() - INTERVAL 30 MINUTE", "NOW() - INTERVAL 5 MINUTE" if status == "delivered" else "NULL"))   # the app and this script may disagree on the time zone: a time in the future keeps the "accepted but never picked up" sweep away from this test order
        oid = int(sql1("SELECT id FROM orders WHERE order_code = '%s'" % code))
        etel_test_db.run_sql("INSERT INTO order_assignments (order_id, service_giver_id) VALUES (%d, %d)" % (oid, sg))
    shop_phone = sql1("SELECT phone FROM users WHERE id = %d" % us)

    s, r = call("courier_get_my_orders", {}, ta)
    rows = {o["order_code"]: o for o in ((r.get("data") or {}).get("orders") or [])}
    check("courier A sees the three orders", all(c in rows for c in codes.values()), list(rows))
    check("an assigned order carries the shop phone", rows.get(codes["act"], {}).get("sg_phone") == shop_phone, rows.get(codes["act"], {}).get("sg_phone"))
    check("an order in transit carries the shop phone", rows.get(codes["way"], {}).get("sg_phone") == shop_phone)
    s, r = call("courier_get_my_orders", {}, ta, "?status=delivered")
    drows = {o["order_code"]: o for o in ((r.get("data") or {}).get("orders") or [])}
    check("a delivered order does NOT carry the shop phone", codes["done"] in drows and not drows[codes["done"]].get("sg_phone"), drows.get(codes["done"]))
    check("the accepted time comes with the courier's own orders", bool(rows.get(codes["act"], {}).get("courier_accepted_at")) and bool(drows.get(codes["done"], {}).get("courier_accepted_at")), rows.get(codes["act"]))
    s, r = call("courier_get_my_orders", {}, tb)
    brows = (r.get("data") or {}).get("orders") or []
    check("courier B sees none of A's orders, so no shop phone", not any(o.get("order_code") in codes.values() for o in brows))
    s, r = call("courier_get_available_orders", {}, tb)
    arows = (r.get("data") or {}).get("orders") or []
    check("the open jobs list never carries a shop phone", not any(o.get("sg_phone") for o in arows), [o.get("sg_phone") for o in arows if o.get("sg_phone")])
    s, r = call("courier_get_my_orders", {}, tc)
    check("a customer is refused", s in (401, 403) or not r.get("success"), (s, r))
    s, r = call("courier_get_my_orders", {})
    check("no login is refused", s in (401, 403) or not r.get("success"), (s, r))

    etel_test_db.run_sql("DELETE oa FROM order_assignments oa JOIN orders o ON o.id = oa.order_id WHERE o.order_code LIKE 'SPH-%-" + SUFFIX + "'; DELETE FROM orders WHERE order_code LIKE 'SPH-%-" + SUFFIX + "'; DELETE FROM service_givers WHERE id = " + str(sg))
    print("\n%d passed, %d failed" % (len(PASS), len(FAIL)))
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
