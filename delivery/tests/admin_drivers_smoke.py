"""
Admin Drivers page (admin_drivers_page, admin_driver_extra, admin_driver_remind), through the real server and real tables:
only an admin may read them, the list pages, filters, sorts and counts behave (online, waiting approval, documents, over the
cash limit, suspended), the drawer data is complete (this week, ready to drive, history), no commission is shown, and the pay
reminder works once per 6 hours and only for a driver who owes money.
The rows this test adds carry the marker DRVPT in the name and the phone 09700010xx and are removed at the end.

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
    sql("DELETE FROM rides WHERE pickup_address LIKE 'DRVPT-%'")
    ids = "SELECT id FROM users WHERE phone LIKE '09700010%'"
    sql("DELETE FROM notifications WHERE user_id IN (" + ids + ")")
    sql("DELETE FROM staff_audit_log WHERE target_id IN (" + ids + ") AND action = 'driver_pay_reminder'")
    sql("DELETE FROM ride_drivers WHERE user_id IN (" + ids + ")")
    sql("DELETE FROM users WHERE phone LIKE '09700010%'")


def rows(d):
    return (d or {}).get("rows") or []


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("admin drivers page")
st, r = call("login", {"phone": "0900000000", "password": "admin1234"})
admin = (r.get("data") or {}).get("token")
st, r = call("login", {"phone": "+251911000001", "password": "etel1234"})
cust = (r.get("data") or {}).get("token")
if not (admin and cust):
    check("demo accounts can sign in", False, (bool(admin), bool(cust)))
    sys.exit(1)

for a in ("admin_drivers_page", "admin_driver_extra", "admin_driver_remind"):
    st, r = call(a, {"id": 1, "user_id": 1})
    check(a + ": nobody signed in is refused", st == 401, (st, r))
    st, r = call(a, {"id": 1, "user_id": 1}, cust)
    check(a + ": a customer is refused", st == 403, (st, r))

cleanup()
st, r = call("admin_drivers_page", {"q": "DRVPT", "days": 7}, admin)
TZ = etel_test_db.tz_from_server(((r.get("data") or {}).get("generated_at")))
cid = one("SELECT id FROM users WHERE phone IN ('0911000001','+251911000001') LIMIT 1") or "1"
T = "(user_id, online, vehicle_type, vehicle_plate, onboarded, identity_match, etel_money_balance, insurance_expiry_date, rating_sum, rating_count, last_seen, license_number, license_photo_url, vehicle_photo_front, vehicle_photo_side, vehicle_photo_back, suspended_at, suspended_reason)"
PH = "'x'"


def driver(n, name, online, veh, plate, onboarded, ident, bal, ins, rate, last, full, susp):
    phone = "09700010%02d" % n
    sql("INSERT INTO users (name, phone, password_hash, role) VALUES ('" + name + "', '" + phone + "', 'x', 'driver')")
    uid = one("SELECT id FROM users WHERE phone = '" + phone + "'")
    ph = "'lic1', '/u/l.jpg', '/u/f.jpg', '/u/s.jpg', '/u/b.jpg'" if full else "'', '', '', '', ''"
    sql("INSERT INTO ride_drivers " + T + " VALUES (" + uid + ", " + str(online) + ", '" + veh + "', '" + plate + "', " + str(onboarded) + ", '" + ident + "', " + str(bal) + ", " + ins + ", " + str(rate * 3) + ", 3, " + last + ", " + ph + ", " + susp + ")")
    return uid


NOW = "NOW()"
alem = driver(1, "DRVPT Alem", 1, "bajaj", "DP-001", 1, "matched", -620, "DATE_ADD(CURDATE(), INTERVAL 21 DAY)", 5, NOW, True, "NULL, NULL")
beke = driver(2, "DRVPT Bekele", 1, "car", "DP-002", 1, "matched", -180, "DATE_ADD(CURDATE(), INTERVAL 10 DAY)", 4, NOW, True, "NULL, NULL")
chal = driver(3, "DRVPT Chaltu", 0, "bajaj", "DP-003", 1, "matched", 0, "DATE_ADD(CURDATE(), INTERVAL 200 DAY)", 4, "DATE_SUB(NOW(), INTERVAL 2 DAY)", True, "NULL, NULL")
dawi = driver(4, "DRVPT Dawit", 0, "car", "DP-004", 0, "unverified", 0, "NULL", 0, "NULL", False, "NULL, NULL")
eden = driver(5, "DRVPT Eden", 0, "car", "DP-005", 1, "mismatch", 0, "DATE_ADD(CURDATE(), INTERVAL 200 DAY)", 0, "NULL", True, "NULL, NULL")
fikr = driver(6, "DRVPT Fikru", 0, "bajaj", "DP-006", 1, "matched", 0, "DATE_ADD(CURDATE(), INTERVAL 200 DAY)", 3, "DATE_SUB(NOW(), INTERVAL 9 DAY)", True, "NOW(), 'Too many complaints'")
gene = driver(7, "DRVPT Genet", 1, "car", "DP-007", 1, "matched", 50, "DATE_SUB(CURDATE(), INTERVAL 5 DAY)", 5, NOW, True, "NULL, NULL")
RC = "(passenger_id, driver_id, status, created_at, completed_at, pickup_address, dropoff_address, vehicle_type, fare_estimate, fare_final, payment_method, distance_km, commission_amt)"
seeded = all([alem, beke, chal, dawi, eden, fikr, gene,
    sql("INSERT INTO rides " + RC + " VALUES (" + cid + ", " + alem + ", 'completed', DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY), 'DRVPT-r1', 'Tabor', 'bajaj', 100, 100, 'cash', 3, 10)"),
    sql("INSERT INTO rides " + RC + " VALUES (" + cid + ", " + alem + ", 'completed', DATE_SUB(NOW(), INTERVAL 2 DAY), DATE_SUB(NOW(), INTERVAL 2 DAY), 'DRVPT-r2', 'Tabor', 'bajaj', 200, 200, 'cash', 5, 20)"),
    sql("INSERT INTO rides " + RC + " VALUES (" + cid + ", " + beke + ", 'in_progress', DATE_SUB(NOW(), INTERVAL 10 MINUTE), NULL, 'DRVPT-r3', 'Tabor', 'car', 150, 0, 'cash', 4, 0)"),
    sql("INSERT INTO rides " + RC + " VALUES (" + cid + ", " + chal + ", 'completed', DATE_SUB(NOW(), INTERVAL 20 DAY), DATE_SUB(NOW(), INTERVAL 20 DAY), 'DRVPT-r4', 'Tabor', 'bajaj', 100, 100, 'cash', 3, 10)"),
])
check("test drivers were added", seeded)

st, r = call("admin_drivers_page", {"q": "DRVPT", "days": 7, "per": 50}, admin)
d = r.get("data") or {}
c = d.get("counts") or {}
check("an admin gets the list", st == 200 and r.get("success") is True, (st, str(r)[:300]))
for k in ("rows", "counts", "total", "page", "pages", "per", "days", "tab", "generated_at", "vehicles", "limit"):
    check("answer has '" + k + "'", k in d, list(d.keys()))
check("counts: all 7", c.get("all") == 7, c)
check("counts: online 3 (suspended never), waiting approval 2 (not approved + ID mismatch)", (c.get("online"), c.get("pending")) == (3, 2), c)
check("counts: documents 2 (ends in 10 days, expired), over limit 1, suspended 1", (c.get("documents"), c.get("over_limit"), c.get("suspended")) == (2, 1, 1), c)
by = dict((x["name"].replace("DRVPT ", ""), x) for x in rows(d))
check("states are right", [by[n]["state"] for n in ("Alem", "Bekele", "Chaltu", "Dawit", "Eden", "Fikru", "Genet")] == ["online", "on_trip", "offline", "pending", "pending", "suspended", "online"], [(n, by[n]["state"]) for n in by])
check("trips in 7 days: Alem 2, Bekele 0 (an open trip is not a trip), Chaltu 0", (by["Alem"]["trips"], by["Bekele"]["trips"], by["Chaltu"]["trips"]) == (2, 0, 0), [by[n]["trips"] for n in by])
check("owed: 620, 180, 0 (credit is not debt)", (by["Alem"]["owed"], by["Bekele"]["owed"], by["Genet"]["owed"]) == (620, 180, 0), [(n, by[n]["owed"]) for n in by])
check("only Alem is over the limit", [n for n in by if by[n]["over"]] == ["Alem"], [(n, by[n]["over"]) for n in by])
check("limit is the owner's number", d.get("limit") == 500, d.get("limit"))
check("documents flag: Bekele and Genet (21 days is not yet due)", sorted([n for n in by if by[n]["docs_due"]]) == ["Bekele", "Genet"], [(n, by[n]["docs_due"]) for n in by])
check("ID mismatch is marked", by["Eden"]["id_mismatch"] is True and by["Alem"]["id_mismatch"] is False)
check("rating shown", by["Alem"]["rating"] == 5.0 and by["Dawit"]["rating"] == 0.0, (by["Alem"]["rating"], by["Dawit"]["rating"]))
check("no commission or fee in the list", "commission" not in json.dumps(d).lower() and "fee" not in json.dumps(d).lower())

for tab, want in (("online", ["Alem", "Bekele", "Genet"]), ("pending", ["Dawit", "Eden"]), ("documents", ["Bekele", "Genet"]), ("over_limit", ["Alem"]), ("suspended", ["Fikru"])):
    st, r = call("admin_drivers_page", {"q": "DRVPT", "tab": tab, "per": 50}, admin)
    got = sorted(x["name"].replace("DRVPT ", "") for x in rows(r.get("data")))
    check("tab " + tab + " shows the right drivers", got == sorted(want), got)

st, r = call("admin_drivers_page", {"q": "DRVPT", "days": 30, "per": 50}, admin)
b30 = dict((x["name"].replace("DRVPT ", ""), x) for x in rows(r.get("data")))
check("period 30 days: Chaltu has 1 trip", b30["Chaltu"]["trips"] == 1, b30["Chaltu"]["trips"])
st, r = call("admin_drivers_page", {"q": "DRVPT", "vehicle": "car", "per": 50}, admin)
check("vehicle filter: 4 cars", len(rows(r.get("data"))) == 4 and all(x["vehicle"] == "car" for x in rows(r.get("data"))), len(rows(r.get("data"))))
st, r = call("admin_drivers_page", {"q": "DP-003"}, admin)
check("search by plate", [x["name"] for x in rows(r.get("data"))] == ["DRVPT Chaltu"], [x["name"] for x in rows(r.get("data"))])
st, r = call("admin_drivers_page", {"q": "970001004"}, admin)
check("search by phone digits (no leading zero)", [x["name"] for x in rows(r.get("data"))] == ["DRVPT Dawit"], [x["name"] for x in rows(r.get("data"))])
st, r = call("admin_drivers_page", {"q": "DRVPT", "sort": "owed_desc", "per": 50}, admin)
check("sort by owed: Alem, then Bekele", [x["name"] for x in rows(r.get("data"))][:2] == ["DRVPT Alem", "DRVPT Bekele"], [x["name"] for x in rows(r.get("data"))][:2])
st, r = call("admin_drivers_page", {"q": "DRVPT", "sort": "trips_desc", "per": 50}, admin)
check("sort by trips: Alem first", rows(r.get("data"))[0]["name"] == "DRVPT Alem")
st, r = call("admin_drivers_page", {"q": "DRVPT", "per": 3, "page": 2}, admin)
check("paging: page 2 of 3, three rows", (r.get("data") or {}).get("page") == 2 and (r.get("data") or {}).get("pages") == 3 and len(rows(r.get("data"))) == 3, (r.get("data") or {}).get("pages"))
st, r = call("admin_drivers_page", {"q": "DRVPT", "per": 3, "page": 99}, admin)
check("a page past the end is clamped", (r.get("data") or {}).get("page") == 3)
st, r = call("admin_drivers_page", {"q": "DRVPT", "export": 1, "per": 1}, admin)
check("export gives every match", len(rows(r.get("data"))) == 7, len(rows(r.get("data"))))
for q in ("x' OR '1'='1", "100%", "a_b", '"; DROP TABLE users; --'):
    st, r = call("admin_drivers_page", {"q": q}, admin)
    check("search is safe for " + q[:12], st == 200 and r.get("success") is True and len(rows(r.get("data"))) == 0, (st, str(r)[:150]))

# the drawer
st, r = call("admin_driver_extra", {"id": int(alem)}, admin)
x = r.get("data") or {}
check("drawer: Alem owes 620, over the limit 500", (x.get("owed"), x.get("limit"), x.get("over")) == (620, 500, True), (x.get("owed"), x.get("limit"), x.get("over")))
check("drawer: this week 2 trips, kept 270 (no percentage shown)", (x.get("week") or {}).get("trips") == 2 and (x.get("week") or {}).get("earned") == 270, x.get("week"))
rd = dict((i["label"], i) for i in x.get("ready") or [])
check("drawer: ready list has ID, licence, vehicle and the three papers", all(k in rd for k in ("ID checked", "Driving licence", "Vehicle photos and plate", "Insurance", "Technical inspection", "Road fund")), list(rd.keys()))
check("drawer: ID ok, insurance ends in 21 days (warn), road fund not added (warn)", (rd["ID checked"]["tone"], rd["Insurance"]["tone"], rd["Insurance"]["text"], rd["Road fund"]["tone"]) == ("ok", "warn", "ends in 21 days", "warn"), rd)
check("drawer: no commission anywhere", "commission" not in json.dumps(x).lower())
st, r = call("admin_driver_extra", {"id": int(gene)}, admin)
rg = dict((i["label"], i) for i in (r.get("data") or {}).get("ready") or [])
check("drawer: an expired paper is red", rg["Insurance"]["tone"] == "bad" and "expired" in rg["Insurance"]["text"], rg["Insurance"])
st, r = call("admin_driver_extra", {"id": int(eden)}, admin)
check("drawer: ID mismatch is red", dict((i["label"], i) for i in (r.get("data") or {}).get("ready") or [])["ID checked"]["tone"] == "bad")
st, r = call("admin_driver_extra", {"id": int(dawi)}, admin)
check("drawer: a new driver has warnings, no crash", st == 200 and (r.get("data") or {}).get("state") == "pending", (st, str(r)[:200]))
st, r = call("admin_driver_extra", {"id": int(fikr)}, admin)
fx = r.get("data") or {}
check("drawer: suspended driver shows the reason in the history", fx.get("suspended") is True and any("Too many complaints" in h["text"] for h in fx.get("history") or []), fx.get("history"))
st, r = call("admin_driver_extra", {"id": 99999999}, admin)
check("drawer: unknown driver is 404", st == 404, (st, r))
st, r = call("admin_driver_extra", {}, admin)
check("drawer: no id is 400", st == 400, (st, r))

# the pay reminder
before = one("SELECT COUNT(*) FROM notifications WHERE user_id = " + alem)
st, r = call("admin_driver_remind", {"user_id": int(chal)}, admin)
check("reminder: a driver who owes nothing is refused", st == 400, (st, r))
st, r = call("admin_driver_remind", {"user_id": 99999999}, admin)
check("reminder: unknown driver is 404", st == 404, (st, r))
st, r = call("admin_driver_remind", {"user_id": int(alem)}, admin)
check("reminder: Alem gets one", st == 200 and r.get("success") is True and (r.get("data") or {}).get("sent") is True, (st, str(r)[:200]))
check("reminder: a notice was saved for the driver", one("SELECT COUNT(*) FROM notifications WHERE user_id = " + alem) == str(int(before or 0) + 1))
check("reminder: the text has no percentage", "%" not in one("SELECT body FROM notifications WHERE user_id = " + alem + " ORDER BY id DESC LIMIT 1"))
st, r = call("admin_driver_remind", {"user_id": int(alem)}, admin)
check("reminder: a second one inside 6 hours is refused", st == 429, (st, str(r)[:200]))
st, r = call("admin_driver_extra", {"id": int(alem)}, admin)
check("reminder: shows in the driver's history", any("Pay reminder sent" in h["text"] for h in (r.get("data") or {}).get("history") or []), (r.get("data") or {}).get("history"))

# asking changed nothing
n_users = one("SELECT COUNT(*) FROM users WHERE phone LIKE '09700010%'")
for _ in range(2):
    call("admin_drivers_page", {"q": "DRVPT"}, admin)
    call("admin_driver_extra", {"id": int(alem)}, admin)
check("asking changed nothing", one("SELECT COUNT(*) FROM users WHERE phone LIKE '09700010%'") == n_users and one("SELECT balance_check FROM (SELECT etel_money_balance AS balance_check FROM ride_drivers WHERE user_id = " + alem + ") z") in ("-620.00", "-620"))

cleanup()
check("test rows removed", one("SELECT COUNT(*) FROM users WHERE phone LIKE '09700010%'") == "0" and one("SELECT COUNT(*) FROM rides WHERE pickup_address LIKE 'DRVPT-%'") == "0")
if fails:
    print("admin drivers page: %d check(s) FAILED" % len(fails))
    sys.exit(1)
print("admin drivers page: all checks passed")
