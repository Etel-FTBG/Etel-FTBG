"""
Admin Dashboard numbers (admin_dashboard), through the real server and real tables:
only an admin may read them, the answer has the shape the page draws, the numbers move when
a trip, an order, an SOS or a payment is added, and asking changes nothing.
The rows this test adds carry the marker DASH-TEST and are removed at the end.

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


TZ = ""   # the app's database time zone, so test rows land on the same "today" as the server's


def sql(q):
    ok, why = etel_test_db.run_sql((("SET time_zone = '" + TZ + "'; ") if TZ else "") + q)
    if not ok:
        print("  sql failed: " + str(why)[:300])
    return ok


def kpi(d, k, part="now"):
    v = ((d.get("kpi") or {}).get(k) or {}).get(part)
    return v if v is not None else 0


def action_count(d, key):
    for it in d.get("action") or []:
        if it.get("key") == key:
            return it.get("count") or 0
    return None


def cleanup():
    sql("DELETE FROM rides WHERE pickup_address = 'DASH-TEST'")
    sql("DELETE FROM orders WHERE order_code LIKE 'DASHT-%'")
    sql("DELETE FROM sos_alerts WHERE message = 'DASH-TEST'")
    sql("DELETE FROM bank_payments WHERE reference_no = 'DASH-TEST'")
    sql("DELETE FROM ride_drivers WHERE user_id = 990001")


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("admin dashboard")
st, r = call("login", {"phone": "0900000000", "password": "admin1234"})
admin = (r.get("data") or {}).get("token")
st, r = call("login", {"phone": "+251911000001", "password": "etel1234"})
cust = (r.get("data") or {}).get("token")
if not (admin and cust):
    check("demo accounts can sign in", False, (bool(admin), bool(cust)))
    sys.exit(1)

st, r = call("admin_dashboard", {})
check("nobody signed in is refused", st == 401, (st, r))
st, r = call("admin_dashboard", {}, cust)
check("a customer is refused", st == 403, (st, r))

cleanup()
st, r = call("admin_dashboard", {"days": 1}, admin)
d0 = r.get("data") or {}
try:
    srv = datetime.datetime.strptime(d0.get("generated_at") or "", "%Y-%m-%d %H:%M:%S")
    mins = int(round((srv - datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)).total_seconds() / 900.0)) * 15
    TZ = "%s%02d:%02d" % ("+" if mins >= 0 else "-", abs(mins) // 60, abs(mins) % 60)
except ValueError:
    TZ = ""
check("an admin gets the dashboard", st == 200 and r.get("success") is True, (st, str(r)[:300]))
for k in ("kpi", "action", "live", "chart", "scope", "days"):
    check("answer has '" + k + "'", k in d0, list(d0.keys()))
K = d0.get("kpi") or {}
for k in ("trips_completed", "orders_delivered", "bookings_value", "etel_earnings", "pickup_min"):
    check("number '" + k + "' has today and the day before", isinstance(K.get(k), dict) and "now" in K[k] and "prev" in K[k], K.get(k))
for k in ("drivers", "couriers"):
    check("'" + k + "' has online and total", isinstance(K.get(k), dict) and isinstance(K[k].get("online"), int) and isinstance(K[k].get("total"), int), K.get(k))
check("cash to collect is a number", isinstance((K.get("cash_to_collect") or {}).get("now"), (int, float)), K.get("cash_to_collect"))
keys = [it.get("key") for it in d0.get("action") or []]
check("needs-your-action has the six lines in order", keys == ["sos", "payments", "over_limit", "documents", "late_orders", "shops"], keys)
check("every action line has a page to open", all(it.get("page") for it in d0.get("action") or []), d0.get("action"))
ch = d0.get("chart") or []
check("chart has 14 days, oldest first", len(ch) == 14 and all("day" in c and "trips" in c and "orders" in c for c in ch) and ch[0]["day"] < ch[-1]["day"], ch[:2])
lv = d0.get("live") or {}
check("live has a count and a list", isinstance(lv.get("active"), int) and isinstance(lv.get("items"), list), lv)
st, r = call("admin_dashboard", {"days": 999}, admin)
check("a strange period is made safe", (r.get("data") or {}).get("days") in (1, 7, 30), (r.get("data") or {}).get("days"))

# add one finished trip and one delivered order today, one finished trip yesterday, an open SOS, a payment to confirm, a trip on the way
seeded = all([
    sql("INSERT INTO rides (passenger_id, driver_id, pickup_address, dropoff_address, status, fare_final, commission_amt, payment_method, assigned_at, arrived_at, completed_at, created_at) "
        "VALUES (1, 1, 'DASH-TEST', 'Haile Resort', 'completed', 200, 20, 'cash', NOW(), DATE_ADD(NOW(), INTERVAL 6 MINUTE), NOW(), NOW())"),
    sql("INSERT INTO rides (passenger_id, driver_id, pickup_address, dropoff_address, status, fare_final, commission_amt, payment_method, completed_at, created_at) "
        "VALUES (1, 1, 'DASH-TEST', 'Atote', 'completed', 100, 10, 'cash', DATE_SUB(CURDATE(), INTERVAL 1 HOUR), DATE_SUB(CURDATE(), INTERVAL 2 HOUR))"),
    sql("INSERT INTO rides (passenger_id, driver_id, pickup_address, dropoff_address, status, created_at) VALUES (1, 1, 'DASH-TEST', 'Bus station', 'in_progress', DATE_ADD(NOW(), INTERVAL 1 MINUTE))"),
    sql("INSERT INTO orders (order_code, customer_id, status, fare_total, service_charge, placed_at, delivered_at) VALUES ('DASHT-1', 1, 'delivered', 150, 5, NOW(), NOW())"),
    sql("INSERT INTO sos_alerts (ride_id, reporter_id, role, message, status, created_at) VALUES (NULL, 1, 'rider', 'DASH-TEST', 'open', NOW())"),
    sql("INSERT INTO bank_payments (user_id, order_id, bank, amount, reference_no, status, created_at) VALUES (1, NULL, 'CBE', 150, 'DASH-TEST', 'pending', NOW())"),
    # a driver whose Etel money is ETB 9,999 below zero: over the debt limit (default 500), cash trips paused
    sql("INSERT INTO ride_drivers (user_id, online, onboarded, etel_money_balance) VALUES (990001, 0, 1, -9999)"),
])
check("test rows added", seeded)
st, r = call("admin_dashboard", {"days": 1}, admin)
d1 = r.get("data") or {}
check("trips completed today went up by 1", kpi(d1, "trips_completed") - kpi(d0, "trips_completed") == 1, (kpi(d0, "trips_completed"), kpi(d1, "trips_completed")))
check("trips completed yesterday went up by 1", kpi(d1, "trips_completed", "prev") - kpi(d0, "trips_completed", "prev") == 1, (kpi(d0, "trips_completed", "prev"), kpi(d1, "trips_completed", "prev")))
check("orders delivered today went up by 1", kpi(d1, "orders_delivered") - kpi(d0, "orders_delivered") == 1)
check("bookings value went up by 200 + 150", abs(kpi(d1, "bookings_value") - kpi(d0, "bookings_value") - 350) < 0.01, (kpi(d0, "bookings_value"), kpi(d1, "bookings_value")))
check("Etel earnings went up by 20 + 5", abs(kpi(d1, "etel_earnings") - kpi(d0, "etel_earnings") - 25) < 0.01, (kpi(d0, "etel_earnings"), kpi(d1, "etel_earnings")))
check("open SOS went up by 1", (action_count(d1, "sos") or 0) - (action_count(d0, "sos") or 0) == 1)
check("drivers over the cash limit went up by 1 (debt = Etel money below zero, as the driver app counts it)", (action_count(d1, "over_limit") or 0) - (action_count(d0, "over_limit") or 0) == 1, (action_count(d0, "over_limit"), action_count(d1, "over_limit")))
check("cash to collect went up by the driver's 9,999 debt", abs(kpi(d1, "cash_to_collect") - kpi(d0, "cash_to_collect") - 9999) < 0.01, (kpi(d0, "cash_to_collect"), kpi(d1, "cash_to_collect")))
check("payments to confirm went up by 1", (action_count(d1, "payments") or 0) - (action_count(d0, "payments") or 0) == 1)
a, b = (d1.get("chart") or [{}])[-1], (ch or [{}])[-1]
check("today's bar in the chart went up by 1 trip and 1 order", a.get("trips", 0) - b.get("trips", 0) == 1 and a.get("orders", 0) - b.get("orders", 0) == 1, (a, b))
check("the trip on the way is in the live list", any(i.get("kind") == "ride" and "Bus station" in (i.get("title") or "") for i in (d1.get("live") or {}).get("items") or []), (d1.get("live") or {}).get("items"))
st, r = call("admin_dashboard", {"days": 1}, admin)
check("asking twice gives the same numbers (it changes nothing)", (r.get("data") or {}).get("kpi") == d1.get("kpi") and (r.get("data") or {}).get("action") == d1.get("action"))
st, r = call("admin_dashboard", {"days": 7}, admin)
d7 = r.get("data") or {}
check("7 days counts at least today's and yesterday's trips", d7.get("days") == 7 and kpi(d7, "trips_completed") >= kpi(d1, "trips_completed") + kpi(d1, "trips_completed", "prev"), (kpi(d7, "trips_completed"), kpi(d1, "trips_completed")))
st, r = call("admin_dashboard", {"days": 1, "scope": "rides"}, admin)
k = (r.get("data") or {}).get("kpi") or {}
check("Ride view: no delivery numbers, ride numbers kept", k.get("orders_delivered") is None and k.get("couriers") is None and isinstance(k.get("trips_completed"), dict), k)
st, r = call("admin_dashboard", {"days": 1, "scope": "orders"}, admin)
k = (r.get("data") or {}).get("kpi") or {}
check("Delivery view: no ride numbers, delivery numbers kept", k.get("trips_completed") is None and k.get("drivers") is None and isinstance(k.get("orders_delivered"), dict), k)
cleanup()

print("\n%d failed" % len(fails) if fails else "\nall passed")
sys.exit(1 if fails else 0)
