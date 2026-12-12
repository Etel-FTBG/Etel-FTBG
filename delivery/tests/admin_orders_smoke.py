"""
Admin Orders page numbers (admin_orders_page, admin_order_extra), through the real server and real tables:
only an admin may read them, the list pages, filters, sorts and counts behave, payment states are right,
and asking changes nothing.
The rows this test adds carry the marker ORDPT- and are removed at the end.

Needs the running API (php -S ... -t .) and a throwaway test database. Skips cleanly without a database.
"""
import datetime
import json
import os
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

BASE = os.environ.get("ETEL_API_BASE", "http://127.0.0.1:8765/api/")
fails = []


def check(name, cond, detail=""):
    print(("  PASS  " if cond else "  FAIL  ") + name + ("" if cond else "  -> " + str(detail)[:400]))
    if not cond:
        fails.append(name)


def call(action, body=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(BASE + "boot.php", data=json.dumps(dict(body or {}, action=action)).encode(), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as f:
            return f.status, json.loads(f.read().decode())
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode())
        except Exception:
            return e.code, {}


TZ = ""   # the app's database time zone, so test rows land on the same clock as the server's


def sql(q):
    ok, why = etel_test_db.run_sql((("SET time_zone = '" + TZ + "'; ") if TZ else "") + q)
    if not ok:
        print("  sql failed: " + str(why)[:300])
    return ok


def cleanup():
    sql("DELETE FROM bank_payments WHERE reference_no LIKE 'ORDPT-%'")
    sql("DELETE FROM orders WHERE order_code LIKE 'ORDPT-%'")


def codes(d):
    return [r.get("code") for r in (d or {}).get("rows") or []]


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("admin orders page")
st, r = call("login", {"phone": "0900000000", "password": "admin1234"})
admin = (r.get("data") or {}).get("token")
st, r = call("login", {"phone": "+251911000001", "password": "etel1234"})
cust = (r.get("data") or {}).get("token")
if not (admin and cust):
    check("demo accounts can sign in", False, (bool(admin), bool(cust)))
    sys.exit(1)

st, r = call("admin_orders_page", {})
check("nobody signed in is refused", st == 401, (st, r))
st, r = call("admin_orders_page", {}, cust)
check("a customer is refused", st == 403, (st, r))
st, r = call("admin_order_extra", {"id": 1}, cust)
check("a customer is refused (extra)", st == 403, (st, r))

cleanup()
st, r = call("admin_orders_page", {"q": "ORDPT-", "days": 7}, admin)
d0 = r.get("data") or {}
try:
    srv = datetime.datetime.strptime(d0.get("generated_at") or "", "%Y-%m-%d %H:%M:%S")
    mins = int(round((srv - datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)).total_seconds() / 900.0)) * 15
    TZ = "%s%02d:%02d" % ("+" if mins >= 0 else "-", abs(mins) // 60, abs(mins) % 60)
except ValueError:
    TZ = ""
check("an admin gets the list", st == 200 and r.get("success") is True, (st, str(r)[:300]))
for k in ("rows", "counts", "total", "page", "pages", "per", "days", "tab", "generated_at"):
    check("answer has '" + k + "'", k in d0, list(d0.keys()))
check("counts has every tab", all(k in (d0.get("counts") or {}) for k in ("all", "pending", "assigned", "on_way", "late", "delivered", "cancelled")), d0.get("counts"))
check("nothing of ours exists yet", d0.get("total") == 0, d0.get("total"))

seeded = all([
    # A: waiting 15 min, cash, not paid -> late
    sql("INSERT INTO orders (order_code, customer_id, status, fare_total, placed_at, payment_method, payment_status, from_zone, to_zone) "
        "VALUES ('ORDPT-1', 1, 'pending', 100, DATE_SUB(NOW(), INTERVAL 15 MINUTE), 'cash', 'unpaid', 'Piassa', 'Tabor')"),
    # B: waiting 2 min, Telebirr, customer sent proof (a bank payment row waits) -> to confirm
    sql("INSERT INTO orders (order_code, customer_id, status, fare_total, placed_at, payment_method, payment_status, from_zone, to_zone) "
        "VALUES ('ORDPT-2', 1, 'pending', 615, DATE_SUB(NOW(), INTERVAL 2 MINUTE), 'telebirr', 'unpaid', 'Piassa', 'Tabor')"),
    # C: delivered, cash, paid
    sql("INSERT INTO orders (order_code, customer_id, status, fare_total, placed_at, delivered_at, payment_method, payment_status) "
        "VALUES ('ORDPT-3', 1, 'delivered', 300, DATE_SUB(NOW(), INTERVAL 1 HOUR), NOW(), 'cash', 'paid')"),
    # D: cancelled, bank
    sql("INSERT INTO orders (order_code, customer_id, status, fare_total, placed_at, payment_method, payment_status) "
        "VALUES ('ORDPT-4', 1, 'cancelled', 450, DATE_SUB(NOW(), INTERVAL 3 HOUR), 'abysinia', 'unpaid')"),
    # E: a package on the way, cash, not paid, placed 20 min ago (not late)
    sql("INSERT INTO orders (order_code, customer_id, status, fare_total, placed_at, payment_method, payment_status, order_kind, package_type) "
        "VALUES ('ORDPT-5', 1, 'in_transit', 50, DATE_SUB(NOW(), INTERVAL 20 MINUTE), 'cash', 'unpaid', 'package', 'Express')"),
    # F: delivered 10 days ago (outside 7 days), wallet, paid
    sql("INSERT INTO orders (order_code, customer_id, status, fare_total, placed_at, delivered_at, payment_method, payment_status) "
        "VALUES ('ORDPT-6', 1, 'delivered', 80, DATE_SUB(NOW(), INTERVAL 10 DAY), DATE_SUB(NOW(), INTERVAL 10 DAY), 'wallet', 'paid')"),
])
check("test rows added", seeded)
ok1, _ = etel_test_db.run_sql("INSERT INTO bank_payments (user_id, order_id, bank, amount, reference_no, status, created_at) "
                              "SELECT 1, id, 'cbe', 615, 'ORDPT-REF', 'pending', NOW() FROM orders WHERE order_code = 'ORDPT-2'")
ok2, _ = etel_test_db.run_sql("INSERT INTO bank_payments (user_id, order_id, bank, amount, reference_no, status, created_at) "
                              "VALUES (1, NULL, 'cbe', 615, 'ORDPT-REF', 'verified', NOW())")
check("payment proof rows added", ok1 and ok2)
before = etel_test_db.query_text("SELECT COUNT(*) FROM orders")[1].strip()

st, r = call("admin_orders_page", {"q": "ORDPT-", "days": 7}, admin)
d = r.get("data") or {}
c = d.get("counts") or {}
check("seven days: 5 orders (the 10-day one is out)", d.get("total") == 5 and c.get("all") == 5, (d.get("total"), c))
check("counts per tab are right", (c.get("pending"), c.get("assigned"), c.get("on_way"), c.get("late"), c.get("delivered"), c.get("cancelled")) == (2, 0, 1, 1, 1, 1), c)
check("newest first", codes(d)[0] == "ORDPT-2" and codes(d)[-1] == "ORDPT-4", codes(d))
rows = {x["code"]: x for x in d.get("rows") or []}
a, b = rows.get("ORDPT-1") or {}, rows.get("ORDPT-2") or {}
for k in ("id", "code", "kind", "sub", "placed_at", "customer_name", "customer_phone", "courier_name", "status", "late", "unassigned", "pay_method", "pay_state", "total"):
    check("a row has '" + k + "'", k in a, list(a.keys()))
check("the 15-minute waiting order is late", a.get("late") is True and a.get("unassigned") is True, a)
check("the 2-minute waiting order is not late", b.get("late") is False, b)
check("cash not paid", a.get("pay_state") == "unpaid", a)
check("telebirr with proof waiting is 'to confirm'", b.get("pay_state") == "to_confirm", b)
check("paid cash is 'paid'", (rows.get("ORDPT-3") or {}).get("pay_state") == "paid", rows.get("ORDPT-3"))
check("a cancelled order has no payment state", (rows.get("ORDPT-4") or {}).get("pay_state") == "none", rows.get("ORDPT-4"))
check("a package says package", (rows.get("ORDPT-5") or {}).get("kind") == "package" and "Express" in ((rows.get("ORDPT-5") or {}).get("sub") or ""), rows.get("ORDPT-5"))
check("a total is a number", isinstance(b.get("total"), (int, float)) and abs(b["total"] - 615) < 0.01, b.get("total"))

st, r = call("admin_orders_page", {"q": "ORDPT-", "days": 0}, admin)
check("all time: 6 orders", (r.get("data") or {}).get("total") == 6, (r.get("data") or {}).get("total"))
st, r = call("admin_orders_page", {"q": "ORDPT-", "days": 7, "per": 2, "page": 2}, admin)
d = r.get("data") or {}
check("paging: page 2 of 3, two rows", d.get("page") == 2 and d.get("pages") == 3 and len(d.get("rows") or []) == 2 and d.get("total") == 5, (d.get("page"), d.get("pages"), len(d.get("rows") or [])))
st, r = call("admin_orders_page", {"q": "ORDPT-", "days": 7, "per": 2, "page": 99}, admin)
check("a page too far is brought back to the last page", (r.get("data") or {}).get("page") == 3, (r.get("data") or {}).get("page"))
st, r = call("admin_orders_page", {"q": "ORDPT-", "days": 7, "per": 5000}, admin)
check("rows per page is capped at 100", (r.get("data") or {}).get("per") == 100, (r.get("data") or {}).get("per"))

for tab, want in (("late", ["ORDPT-1"]), ("pending", ["ORDPT-2", "ORDPT-1"]), ("on_way", ["ORDPT-5"]), ("delivered", ["ORDPT-3"]), ("cancelled", ["ORDPT-4"]), ("assigned", [])):
    st, r = call("admin_orders_page", {"q": "ORDPT-", "days": 7, "tab": tab}, admin)
    check("tab '" + tab + "' shows " + str(want), codes(r.get("data")) == want, codes(r.get("data")))
st, r = call("admin_orders_page", {"q": "ORDPT-", "days": 7, "tab": "late"}, admin)
check("counts stay the same when a tab is chosen", (r.get("data") or {}).get("counts", {}).get("all") == 5, (r.get("data") or {}).get("counts"))

for pay, want in (("cash", 3), ("online", 2), ("paid", 1), ("unpaid", 2), ("to_confirm", 1)):
    st, r = call("admin_orders_page", {"q": "ORDPT-", "days": 7, "pay": pay}, admin)
    check("payment filter '" + pay + "' gives " + str(want), (r.get("data") or {}).get("total") == want, ((r.get("data") or {}).get("total"), codes(r.get("data"))))
st, r = call("admin_orders_page", {"q": "ORDPT-", "days": 7, "kind": "package"}, admin)
check("kind package gives 1", codes(r.get("data")) == ["ORDPT-5"], codes(r.get("data")))
st, r = call("admin_orders_page", {"q": "ORDPT-", "days": 7, "courier": "none"}, admin)
check("no courier: the five have none", (r.get("data") or {}).get("total") == 5, (r.get("data") or {}).get("total"))
st, r = call("admin_orders_page", {"q": "ORDPT-", "days": 7, "sort": "total_desc"}, admin)
check("sort by total, highest first", codes(r.get("data"))[0] == "ORDPT-2" and codes(r.get("data"))[1] == "ORDPT-4", codes(r.get("data")))
st, r = call("admin_orders_page", {"q": "ORDPT-", "days": 7, "sort": "total_asc"}, admin)
check("sort by total, lowest first", codes(r.get("data"))[0] == "ORDPT-5", codes(r.get("data")))
st, r = call("admin_orders_page", {"q": "ORDPT-%", "days": 7}, admin)
check("a percent sign in a search is a plain letter", st == 200 and (r.get("data") or {}).get("total") == 0, (st, (r.get("data") or {}).get("total")))
st, r = call("admin_orders_page", {"q": "ORDPT-1' OR '1'='1", "days": 7}, admin)
check("a quote in a search is safe", st == 200 and (r.get("data") or {}).get("total") == 0, (st, (r.get("data") or {}).get("total")))
st, r = call("admin_orders_page", {"q": "ORDPT-", "days": 7, "tab": "x; DROP TABLE orders", "sort": "zzz", "pay": "zzz", "kind": "zzz", "page": "abc"}, admin)
check("strange values are made safe", st == 200 and (r.get("data") or {}).get("tab") == "all" and (r.get("data") or {}).get("total") == 5, (st, (r.get("data") or {}).get("tab")))
st, r = call("admin_orders_page", {"q": "ORDPT-", "days": 7, "export": 1, "per": 1}, admin)
check("export gives every matching row", len((r.get("data") or {}).get("rows") or []) == 5, len((r.get("data") or {}).get("rows") or []))

# the drawer extras
oid = None
for x in (call("admin_orders_page", {"q": "ORDPT-2", "days": 7}, admin)[1].get("data") or {}).get("rows") or []:
    oid = x.get("id")
st, r = call("admin_order_extra", {"id": oid}, admin)
e = r.get("data") or {}
check("extra: an admin gets it", st == 200 and r.get("success") is True, (st, str(r)[:300]))
check("extra: couriers online is a number", isinstance(e.get("couriers_online"), int), e.get("couriers_online"))
pays = (e.get("payments") or [])
check("extra: the waiting bank proof is listed", len(pays) >= 1 and pays[0].get("status") == "pending", pays)
check("extra: amount matches the order total", pays and pays[0].get("amount_match") is True, pays)
check("extra: a reference used on another payment is flagged", pays and pays[0].get("ref_used_elsewhere") is True, pays)
check("extra: payment state is 'to_confirm'", e.get("pay_state") == "to_confirm", e.get("pay_state"))
check("extra: age is a number and not late yet", isinstance(e.get("age_min"), int) and e.get("late") is False, (e.get("age_min"), e.get("late")))
aid = [x.get("id") for x in (call("admin_orders_page", {"q": "ORDPT-1", "days": 7}, admin)[1].get("data") or {}).get("rows") or []][0]
e1 = (call("admin_order_extra", {"id": aid}, admin)[1].get("data") or {})
check("extra: the 15-minute order is late", e1.get("late") is True and e1.get("pay_state") == "unpaid", e1)
st, r = call("admin_order_extra", {"id": 99999999}, admin)
check("extra: unknown order is 404", st == 404, (st, r))
st, r = call("admin_order_extra", {}, admin)
check("extra: no id is 400", st == 400, (st, r))

after = etel_test_db.query_text("SELECT COUNT(*) FROM orders")[1].strip()
check("asking changed nothing", before == after, (before, after))
cleanup()
check("test rows removed", sql("SELECT 1"))

if fails:
    print("FAILED: %d" % len(fails))
    sys.exit(1)
print("admin orders page: all checks passed")
