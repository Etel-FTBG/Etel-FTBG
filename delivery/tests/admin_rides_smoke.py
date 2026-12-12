"""
Admin Rides page numbers (admin_rides_page, admin_ride_extra), through the real server and real tables:
only an admin with rides.view may read them, the list pages, filters, sorts and counts behave, "over quote" is right
(open trips and agreed prices never count), the drawer data is complete, and asking changes nothing.
The rows this test adds carry the marker RIDPT- in the pickup address and are removed at the end.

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


TZ = ""   # the app's database time zone, so test rows land on the same "now" and "today" as the server's


def sql(q):
    ok, why = etel_test_db.run_sql((("SET time_zone = '" + TZ + "'; ") if TZ else "") + q)
    if not ok:
        print("  sql failed: " + str(why)[:300])
    return ok


def one(q):
    res = etel_test_db.query_text(q)
    return (res[1] or "").strip() if res[0] else ""


def cleanup():
    sql("DELETE FROM rides WHERE pickup_address LIKE 'RIDPT-%'")


def rows(d):
    return (d or {}).get("rows") or []


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("admin rides page")
st, r = call("login", {"phone": "0900000000", "password": "admin1234"})
admin = (r.get("data") or {}).get("token")
st, r = call("login", {"phone": "+251911000001", "password": "etel1234"})
cust = (r.get("data") or {}).get("token")
if not (admin and cust):
    check("demo accounts can sign in", False, (bool(admin), bool(cust)))
    sys.exit(1)

for a in ("admin_rides_page", "admin_ride_extra"):
    st, r = call(a, {"id": 1})
    check(a + ": nobody signed in is refused", st == 401, (st, r))
    st, r = call(a, {"id": 1}, cust)
    check(a + ": a customer is refused", st == 403, (st, r))

cleanup()
cid = one("SELECT id FROM users WHERE phone IN ('0911000001','+251911000001') LIMIT 1") or "1"
did = one("SELECT id FROM users WHERE role = 'driver' ORDER BY id LIMIT 1") or "2"
st, r = call("admin_rides_page", {"q": "RIDPT-", "days": 7}, admin)
d0 = r.get("data") or {}
TZ = etel_test_db.tz_from_server(d0.get("generated_at"))
check("an admin gets the list", st == 200 and r.get("success") is True, (st, str(r)[:300]))
for k in ("rows", "counts", "total", "page", "pages", "per", "days", "tab", "generated_at", "vehicles"):
    check("answer has '" + k + "'", k in d0, list(d0.keys()))
check("counts has every tab", all(k in (d0.get("counts") or {}) for k in ("all", "searching", "on_trip", "completed", "cancelled", "over_quote")), d0.get("counts"))
check("nothing of ours exists yet", d0.get("total") == 0, d0.get("total"))

BD = '{"fare_base":100,"fare_distance":305.7,"fare_wait":0,"wait_minutes":0,"fare_surge_mult":1.3,"fare_surge_etb":121.71,"fare_floor_topup":0,"fare_total":527.41}'
cols = "(passenger_id, driver_id, status, created_at, pickup_address, dropoff_address, vehicle_type, fare_estimate, fare_final, open_trip, agreed_fare, payment_method, distance_km, traveled_km"
seeded = all([
    sql("INSERT INTO rides " + cols + ") VALUES (" + cid + ", NULL, 'searching', DATE_SUB(NOW(), INTERVAL 3 MINUTE), 'RIDPT-1 Piassa', 'Haile Resort', 'bajaj', 160, 0, 0, NULL, 'cash', 4.1, 0)"),
    sql("INSERT INTO rides " + cols + ") VALUES (" + cid + ", " + did + ", 'accepted', DATE_SUB(NOW(), INTERVAL 5 MINUTE), 'RIDPT-2 University', 'Atote', 'qute', 100, 0, 0, NULL, 'cash', 3, 0)"),
    sql("INSERT INTO rides " + cols + ") VALUES (" + cid + ", " + did + ", 'in_progress', DATE_SUB(NOW(), INTERVAL 20 MINUTE), 'RIDPT-3 Tabor', 'Bus station', 'car', 210, 0, 0, NULL, 'cash', 5, 1.2)"),
    sql("INSERT INTO rides " + cols + ", fare_breakdown_json, started_at, completed_at, assigned_at, arrived_at) VALUES (" + cid + ", " + did + ", 'completed', DATE_SUB(NOW(), INTERVAL 2 HOUR), 'RIDPT-4 Amora Gedel', 'Piassa', 'bajaj', 205.68, 527.41, 0, NULL, 'cash', 10.2, 10.2, '" + BD + "', DATE_SUB(NOW(), INTERVAL 100 MINUTE), DATE_SUB(NOW(), INTERVAL 90 MINUTE), DATE_SUB(NOW(), INTERVAL 115 MINUTE), DATE_SUB(NOW(), INTERVAL 105 MINUTE))"),
    sql("INSERT INTO rides " + cols + ") VALUES (" + cid + ", " + did + ", 'completed', DATE_SUB(NOW(), INTERVAL 3 HOUR), 'RIDPT-5 Referral', 'Tabor', 'qute', 180, 186.50, 0, NULL, 'cash', 4, 4)"),
    sql("INSERT INTO rides " + cols + ") VALUES (" + cid + ", " + did + ", 'completed', DATE_SUB(NOW(), INTERVAL 4 HOUR), 'RIDPT-6 Atote', 'University', 'bajaj', 100, 140, 0, NULL, 'telebirr', 4, 4)"),
    sql("INSERT INTO rides " + cols + ") VALUES (" + cid + ", " + did + ", 'completed', DATE_SUB(NOW(), INTERVAL 5 HOUR), 'RIDPT-7 Open', 'Open trip', 'bajaj', 0, 300, 1, NULL, 'cash', 8, 8)"),
    sql("INSERT INTO rides " + cols + ") VALUES (" + cid + ", " + did + ", 'completed', DATE_SUB(NOW(), INTERVAL 6 HOUR), 'RIDPT-8 Agreed', 'Far', 'car', 100, 300, 0, 300, 'cash', 8, 8)"),
    sql("INSERT INTO rides " + cols + ", cancel_reason, cancelled_at) VALUES (" + cid + ", NULL, 'cancelled', DATE_SUB(NOW(), INTERVAL 7 HOUR), 'RIDPT-9 Bus station', 'Tabor', 'bajaj', 95, 0, 0, NULL, 'cash', 3, 0, 'Rider changed mind', DATE_SUB(NOW(), INTERVAL 7 HOUR))"),
])
check("test rides were added", seeded)

st, r = call("admin_rides_page", {"q": "RIDPT-", "days": 7, "per": 50}, admin)
d = r.get("data") or {}
c = d.get("counts") or {}
check("counts: all 9", c.get("all") == 9, c)
check("counts: 1 searching, 2 on trip, 5 completed, 1 cancelled", (c.get("searching"), c.get("on_trip"), c.get("completed"), c.get("cancelled")) == (1, 2, 5, 1), c)
check("counts: over quote is 2 (open trip and agreed price never count)", c.get("over_quote") == 2, c)
by = dict((x["from"].split(" ")[0], x) for x in rows(d))
check("code looks like R-0409", all(x["code"].startswith("R-") and len(x["code"]) >= 6 for x in rows(d)), [x["code"] for x in rows(d)][:3])
check("over flag on the two over rides", by["RIDPT-4"]["over"] is True and by["RIDPT-6"]["over"] is True and by["RIDPT-5"]["over"] is False and by["RIDPT-7"]["over"] is False and by["RIDPT-8"]["over"] is False, [(k, v["over"]) for k, v in by.items()])
check("diff percent: +156 and +4", by["RIDPT-4"]["diff_pct"] == 156 and by["RIDPT-5"]["diff_pct"] == 4, (by["RIDPT-4"]["diff_pct"], by["RIDPT-5"]["diff_pct"]))
check("final is empty until the ride is completed", by["RIDPT-1"]["final"] is None and by["RIDPT-3"]["final"] is None and by["RIDPT-4"]["final"] == 527.41, by["RIDPT-3"]["final"])
check("a ride with no driver has none", by["RIDPT-1"]["driver_id"] == 0 and by["RIDPT-2"]["driver_id"] != 0)
check("vehicle list includes bajaj", "bajaj" in (d.get("vehicles") or []), d.get("vehicles"))

for tab, n in (("searching", 1), ("on_trip", 2), ("completed", 5), ("cancelled", 1), ("over_quote", 2)):
    st, r = call("admin_rides_page", {"q": "RIDPT-", "days": 7, "tab": tab, "per": 50}, admin)
    dd = r.get("data") or {}
    check("tab " + tab + " lists " + str(n), len(rows(dd)) == n and dd.get("total") == n, (len(rows(dd)), dd.get("total")))
st, r = call("admin_rides_page", {"q": "RIDPT-", "days": 7, "tab": "over_quote", "per": 50}, admin)
check("over tab holds exactly the two over rides", sorted(x["from"].split(" ")[0] for x in rows(r.get("data"))) == ["RIDPT-4", "RIDPT-6"])
st, r = call("admin_rides_page", {"q": "RIDPT-", "days": 7, "vehicle": "qute", "per": 50}, admin)
check("vehicle filter: qute is 2", (r.get("data") or {}).get("total") == 2, (r.get("data") or {}).get("total"))
check("vehicle filter keeps counts of its own", ((r.get("data") or {}).get("counts") or {}).get("all") == 2)
st, r = call("admin_rides_page", {"q": "RIDPT-", "days": 7, "pay": "online", "per": 50}, admin)
check("payment filter: online is 1", (r.get("data") or {}).get("total") == 1, (r.get("data") or {}).get("total"))
st, r = call("admin_rides_page", {"q": "RIDPT-", "days": 7, "driver": "none", "per": 50}, admin)
check("no-driver filter: 2 (searching, cancelled)", (r.get("data") or {}).get("total") == 2, (r.get("data") or {}).get("total"))
st, r = call("admin_rides_page", {"q": "RIDPT-", "days": 1, "per": 50}, admin)
check("period: today holds the rides of the last hours", (r.get("data") or {}).get("total", 0) >= 1)
st, r = call("admin_rides_page", {"q": "RIDPT-4", "days": 7}, admin)
check("search by address text finds one", (r.get("data") or {}).get("total") == 1, (r.get("data") or {}).get("total"))
rid4 = int(one("SELECT id FROM rides WHERE pickup_address LIKE 'RIDPT-4%'"))
st, r = call("admin_rides_page", {"q": "R-%04d" % rid4, "days": 0}, admin)
check("search by the ride code finds it", any(x["id"] == rid4 for x in rows(r.get("data"))), str(r)[:200])
st, r = call("admin_rides_page", {"q": "RIDPT-", "days": 7, "sort": "final_desc", "per": 50, "tab": "completed"}, admin)
fs = [x["final"] for x in rows(r.get("data"))]
check("sort: final high to low", fs == sorted(fs, reverse=True), fs)
st, r = call("admin_rides_page", {"q": "RIDPT-", "days": 7, "per": 4, "page": 2}, admin)
dd = r.get("data") or {}
check("paging: 9 rides, 4 a page -> 3 pages, page 2 has 4", dd.get("pages") == 3 and dd.get("page") == 2 and len(rows(dd)) == 4, (dd.get("pages"), dd.get("page"), len(rows(dd))))
st, r = call("admin_rides_page", {"q": "RIDPT-", "days": 7, "per": 4, "page": 99}, admin)
check("paging: a page too far is clamped", (r.get("data") or {}).get("page") == 3)
st, r = call("admin_rides_page", {"q": "RIDPT-", "days": 7, "export": 1}, admin)
check("export gives every match", len(rows(r.get("data"))) == 9, len(rows(r.get("data"))))
st, r = call("admin_rides_page", {"q": "x' OR 1=1 -- ", "days": 7}, admin)
check("a quote mark in the search is harmless", st == 200 and (r.get("data") or {}).get("total") == 0, (st, str(r)[:200]))
st, r = call("admin_rides_page", {"q": "%", "days": 7}, admin)
check("a percent sign is searched as text, not a wildcard", (r.get("data") or {}).get("total") == 0, (r.get("data") or {}).get("total"))

before = one("SELECT COUNT(*) FROM rides")
st, r = call("admin_ride_extra", {"id": rid4}, admin)
e = r.get("data") or {}
check("extra: the over ride is over with +156%", st == 200 and e.get("over") is True and e.get("diff_pct") == 156 and e.get("quote") == 205.68 and e.get("final") == 527.41, str(r)[:300])
check("extra: the rule percent and the limit are given", e.get("cap_pct", 0) > 0 and e.get("limit", 0) > e.get("quote", 0), (e.get("cap_pct"), e.get("limit")))
check("extra: fare lines come from the saved breakdown", (e.get("lines") or {}).get("base") == 100 and (e.get("lines") or {}).get("distance") == 305.7 and (e.get("lines") or {}).get("surge_mult") == 1.3, e.get("lines"))
check("extra: people and route", (e.get("rider") or {}).get("name") is not None and (e.get("driver") or {}).get("id") and e.get("from", "").startswith("RIDPT-4") and e.get("to") == "Piassa", str(e)[:300])
check("extra: the timeline has booked, accepted, arrived, started, completed", [t["label"] for t in e.get("timeline") or []] == ["Booked", "Driver accepted", "Driver arrived", "Trip started", "Completed"], e.get("timeline"))
check("extra: no commission or fee percentage is shown", "commission" not in json.dumps(e).lower() and "5%" not in json.dumps(e))
rid1 = int(one("SELECT id FROM rides WHERE pickup_address LIKE 'RIDPT-1%'"))
st, r = call("admin_ride_extra", {"id": rid1}, admin)
e1 = r.get("data") or {}
check("extra: a searching ride has no driver and no final", e1.get("driver") is None and e1.get("final") is None and e1.get("status") == "searching", str(e1)[:200])
rid7 = int(one("SELECT id FROM rides WHERE pickup_address LIKE 'RIDPT-7%'"))
st, r = call("admin_ride_extra", {"id": rid7}, admin)
check("extra: an open trip is never over", (r.get("data") or {}).get("over") is False and (r.get("data") or {}).get("open_trip") is True)
rid9 = int(one("SELECT id FROM rides WHERE pickup_address LIKE 'RIDPT-9%'"))
st, r = call("admin_ride_extra", {"id": rid9}, admin)
check("extra: a cancelled ride has its reason", (r.get("data") or {}).get("cancel_reason") == "Rider changed mind", str(r)[:200])
st, r = call("admin_ride_extra", {"id": 99999999}, admin)
check("extra: unknown ride is 404", st == 404, (st, r))
st, r = call("admin_ride_extra", {}, admin)
check("extra: no id is 400", st == 400, (st, r))
after = one("SELECT COUNT(*) FROM rides")
check("asking changed nothing", before == after, (before, after))

cleanup()
check("test rows removed", one("SELECT COUNT(*) FROM rides WHERE pickup_address LIKE 'RIDPT-%'") == "0")

if fails:
    print("FAILED: %d" % len(fails))
    sys.exit(1)
print("admin rides page: all checks passed")
