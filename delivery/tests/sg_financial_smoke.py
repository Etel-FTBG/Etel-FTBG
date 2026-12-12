"""
ETEL Delivery -- the shop's Money numbers (sg_financial_report) over the real API.

    php -S 127.0.0.1:8765 -t . > /tmp/etel-php.log 2>&1 &
    python3 tests/sg_financial_smoke.py

A cancelled order is not money that is "awaiting payment": it must not be counted as unpaid. Paid money and the split by payment method stay as they were.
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


def main():
    s, r = call("login", {"phone": "0900000000", "password": "admin1234"})
    admin = (r.get("data") or {}).get("token")
    if not admin:
        print("SKIP: no seeded admin"); return 0
    etel_test_db.run_sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%' OR identifier LIKE 'upload:%'")
    sg_phone = "+251955" + TAIL
    call("admin_create_service_giver", {"name": "Money SG " + SUFFIX, "phone": sg_phone, "password": "testpass123", "business_name": "Money Kitchen",
                                        "service_type": "food", "vehicle_type": "on_foot", "zone": "Mehal Ketema"}, admin)
    s, r = call("sg_login", {"phone": sg_phone, "password": "testpass123"})
    sg = (r.get("data") or {}).get("token")
    sgid = int(sql1("SELECT sg.id FROM service_givers sg JOIN users u ON u.id = sg.user_id WHERE u.phone = '%s'" % sg_phone))
    cust = int(sql1("SELECT id FROM users WHERE role = 'admin' LIMIT 1"))
    codes = []

    def order(code, method, pay, status, fare):
        codes.append(code)
        etel_test_db.run_sql("INSERT INTO orders (order_code, customer_id, from_zone, to_zone, status, payment_method, payment_status, fare_total, placed_at) "
                             "VALUES ('%s', %d, 'Shop', 'Tabor', '%s', '%s', '%s', %s, NOW())" % (code, cust, status, method, pay, fare))
        oid = int(sql1("SELECT id FROM orders WHERE order_code = '%s'" % code))
        etel_test_db.run_sql("INSERT INTO order_assignments (order_id, service_giver_id, status) VALUES (%d, %d, 'assigned')" % (oid, sgid))

    order("MNY-%s-1" % SUFFIX, "cash", "paid", "delivered", 100)
    order("MNY-%s-2" % SUFFIX, "telebirr", "paid", "delivered", 200)
    order("MNY-%s-3" % SUFFIX, "cash", "unpaid", "pending", 50)
    order("MNY-%s-4" % SUFFIX, "telebirr", "unpaid", "cancelled", 400)
    order("MNY-%s-5" % SUFFIX, "cash", "unpaid", "cancelled", 30)

    s, r = call("sg_financial_report", {"days": "30"}, sg)
    d = r.get("data") or {}
    print("1. The Money report")
    check("the report loads", r.get("success") is True, r)
    check("paid money is counted (100 + 200)", abs(float(d.get("paid_total", -1)) - 300) < 0.01, d)
    check("awaiting payment counts only a live order (50), NOT the cancelled ones (400 + 30)", abs(float(d.get("unpaid_total", -1)) - 50) < 0.01, d)
    bm = d.get("by_method") or {}
    check("cash: 1 paid (100), 1 unpaid (50)", bm.get("cash", {}).get("paid_count") == 1 and abs(bm.get("cash", {}).get("unpaid_total", -1) - 50) < 0.01, bm)
    check("telebirr: 1 paid (200), nothing unpaid (the cancelled one is not counted)", bm.get("telebirr", {}).get("paid_count") == 1 and bm.get("telebirr", {}).get("unpaid_count") == 0, bm)
    check("the report shows no fee or commission figure", "fee" not in json.dumps(d).lower() and "commission" not in json.dumps(d).lower(), d)

    for c in codes:
        etel_test_db.run_sql("DELETE FROM order_assignments WHERE order_id IN (SELECT id FROM orders WHERE order_code = '%s')" % c)
        etel_test_db.run_sql("DELETE FROM orders WHERE order_code = '%s'" % c)
    print("\n%d passed, %d failed" % (len(PASS), len(FAIL)))
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
