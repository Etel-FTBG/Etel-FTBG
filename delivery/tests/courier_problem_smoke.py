"""
ETEL Delivery -- the courier "Problem" button over the real API (action courier_report_problem).

    php -S 127.0.0.1:8765 -t . > /tmp/etel-php.log 2>&1 &
    python3 tests/courier_problem_smoke.py

Proves: a courier can report one of four problems on HIS OWN order that is still in progress; the report is saved in the existing order_issues table and shows
to admin staff (admin_get_order_issues and the notification centre); the courier KEEPS the order (nothing about the order changes); another courier, a customer,
no login, a delivered order and an unknown problem type are refused; the same problem twice in 10 minutes is saved once.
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
KINDS = {"shop_closed": "courier: shop closed", "no_answer": "courier: customer no answer", "wrong_address": "courier: wrong address", "accident": "courier: accident/vehicle"}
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
    adm = (r.get("data") or {}).get("token")
    if not adm:
        print("SKIP: no seeded admin"); return 0
    call("admin_get_order_issues", {}, adm)   # makes sure the order_issues table exists (the server creates it on first use)
    pa, ta, ua = make("probA", "courier", 1)
    pb, tb, ub = make("probB", "courier", 2)
    pc, tc, uc = make("probC", "customer", 3)
    ca = int(sql1("SELECT id FROM couriers WHERE user_id = %d" % ua) or 0)
    check("two couriers and a customer are ready", bool(ta and tb and tc and ca and uc))
    ids = {}
    for key, status in (("act", "picked_up"), ("done", "delivered")):
        code = "PRB-%s-%s" % (key, SUFFIX)
        etel_test_db.run_sql("INSERT INTO orders (order_code, customer_id, courier_id, from_zone, to_zone, status, delivery_fee, fare_total, payment_method, placed_at, courier_accepted_at) "
                             "VALUES ('%s', %d, %d, 'Mehal Ketema', 'Tabor', '%s', 60, 200, 'cash', NOW() - INTERVAL 40 MINUTE, NOW() + INTERVAL 1 DAY)" % (code, uc, ca, status))
        ids[key] = int(sql1("SELECT id FROM orders WHERE order_code = '%s'" % code))
    oid = ids["act"]

    s, r = call("courier_report_problem", {"order_id": oid, "kind": "nonsense"}, ta)
    check("an unknown problem type is refused", s == 400 or not r.get("success"), (s, r))
    s, r = call("courier_report_problem", {"order_id": oid, "kind": "shop_closed"}, tb)
    check("another courier cannot report on this order", not r.get("success"), (s, r))
    s, r = call("courier_report_problem", {"order_id": oid, "kind": "shop_closed"}, tc)
    check("a customer is refused", not r.get("success"), (s, r))
    s, r = call("courier_report_problem", {"order_id": oid, "kind": "shop_closed"})
    check("no login is refused", not r.get("success"), (s, r))
    s, r = call("courier_report_problem", {"order_id": ids["done"], "kind": "shop_closed"}, ta)
    check("a delivered order is refused", not r.get("success"), (s, r))
    check("nothing was saved by the refused calls", sql1("SELECT COUNT(*) FROM order_issues WHERE order_id IN (%d,%d)" % (oid, ids["done"])) == "0")

    before = sql1("SELECT CONCAT(status,'|',courier_id,'|',IFNULL(courier_accepted_at,'')) FROM orders WHERE id = %d" % oid)
    saved = {}
    for kind, cat in KINDS.items():
        note = "Gate locked, waited 10 min" if kind == "shop_closed" else ""
        s, r = call("courier_report_problem", {"order_id": oid, "kind": kind, "note": note}, ta)
        saved[kind] = (r.get("data") or {}).get("id")
        check("the courier reports '%s'" % kind, bool(r.get("success")) and bool(saved[kind]), (s, r))
    check("the courier KEEPS the order (status, courier and accepted time unchanged)", sql1("SELECT CONCAT(status,'|',courier_id,'|',IFNULL(courier_accepted_at,'')) FROM orders WHERE id = %d" % oid) == before)
    check("four reports are saved, all open, all from this courier", sql1("SELECT COUNT(*) FROM order_issues WHERE order_id = %d AND status = 'open' AND reporter_id = %d" % (oid, ua)) == "4")
    check("each report has its own readable category", all(sql1("SELECT COUNT(*) FROM order_issues WHERE order_id = %d AND category = '%s'" % (oid, cat)) == "1" for cat in KINDS.values()))
    check("the courier's note is saved with the shop-closed report", "Gate locked" in sql1("SELECT details FROM order_issues WHERE id = %d" % int(saved["shop_closed"] or 0)))
    s, r = call("courier_report_problem", {"order_id": oid, "kind": "shop_closed"}, ta)
    check("the same problem twice in 10 minutes is saved once", bool(r.get("success")) and sql1("SELECT COUNT(*) FROM order_issues WHERE order_id = %d AND category = 'courier: shop closed'" % oid) == "1", (s, r))

    s, r = call("admin_get_order_issues", {}, adm)
    rows = [i for i in ((r.get("data") or {}).get("issues") or []) if str(i.get("order_id")) == str(oid)]
    check("admin staff see the four reports with the courier's name and the order code", len(rows) == 4 and all(i.get("reporter_name") and i.get("order_code") for i in rows), rows[:1])
    s, r = call("admin_notifications", {}, adm)
    items = [i for i in ((r.get("data") or {}).get("items") or []) if str(i.get("key", "")).startswith("orderissue:") and "courier" in str(i.get("title", "")).lower()]
    check("the admin notification centre lists them (Deliveries tab)", len(items) >= 4 and all(i.get("tab") == "deliveries" for i in items), items[:1])

    etel_test_db.run_sql("DELETE FROM order_issues WHERE order_id IN (%d,%d); DELETE FROM orders WHERE order_code LIKE 'PRB-%%-%s'" % (oid, ids["done"], SUFFIX))
    print("\n%d passed, %d failed" % (len(PASS), len(FAIL)))
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
