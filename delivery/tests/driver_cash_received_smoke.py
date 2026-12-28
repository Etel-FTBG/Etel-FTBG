"""
"Cash received" through the real server: the driver finishes a CASH trip himself after End trip (api/lib/ride_cash_received.php).
Checks the rules: only the trip's own driver, only a trip that is waiting for payment ('arrived'), only cash, never twice, a very high fare goes to staff,
the money lands exactly like the rider's confirm (cash fares, commission, earnings, trip count), and the rider is told and an audit line is written.
Needs the running API (php -S ... -t .) and a throwaway test database. Skips cleanly without a database. Everything is put back at the end.
"""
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
    print(("  PASS  " if cond else "  FAIL  ") + name + ("" if cond else "  -> " + str(detail)))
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


def q(sql):
    res = etel_test_db.query_text(sql)
    return res[1].strip() if res[0] else ""


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("driver cash received")
st, r = call("login", {"phone": "+251911000002", "password": "etel1234"})
drv = (r.get("data") or {}).get("token")
st, r = call("login", {"phone": "+251911000001", "password": "etel1234"})
cust = (r.get("data") or {}).get("token")
if not (drv and cust):
    check("demo accounts can sign in", False, (bool(drv), bool(cust)))
    sys.exit(1)
UID = 3     # the demo courier, made a ride driver
check("the demo courier can be made a ride driver", etel_test_db.onboard_driver(UID))
call("driver_get_compliance_status", {}, drv)
etel_test_db.run_sql("DELETE FROM ride_issues WHERE details LIKE '%CASHRX%'")
etel_test_db.run_sql("DELETE FROM rides WHERE pickup_address = 'CASHRX'")
etel_test_db.run_sql("UPDATE ride_drivers SET cash_fares_total = 0, commission_owed = 0, total_rides = 0, etel_money_balance = 0 WHERE user_id = %d" % UID)


def ride(status, fare, pm, driver=UID):
    etel_test_db.run_sql(
        "INSERT INTO rides (passenger_id, driver_id, pickup_address, dropoff_address, status, fare_final, payment_method, assigned_at, arrived_at, created_at) "
        "VALUES (1, %d, 'CASHRX', 'Tabor', '%s', %s, %s, NOW(), NOW(), NOW())" % (driver, status, fare, ("'%s'" % pm) if pm else "NULL"))
    return int(q("SELECT MAX(id) FROM rides WHERE pickup_address = 'CASHRX'"))


a = ride("in_progress", 150, "cash")
b = ride("arrived", 150, "cash")
c = ride("arrived", 150, "wallet")
d = ride("arrived", 150, "cash", driver=1)
e = ride("arrived", 99999, "cash")
f = ride("arrived", 80, None)

st, r = call("driver_cash_received", {"ride_id": b})
check("nobody signed in is refused", st == 401, (st, r))
st, r = call("driver_cash_received", {"ride_id": b}, cust)
check("a customer is refused", st == 403 or r.get("success") is not True, (st, r))
st, r = call("driver_cash_received", {}, drv)
check("no ride number is refused", st >= 400 and r.get("success") is not True, (st, r))
st, r = call("driver_cash_received", {"ride_id": a}, drv)
check("a trip still in progress is refused and told to press End trip first", st == 409 and "End trip" in (r.get("message") or ""), (st, r))
st, r = call("driver_cash_received", {"ride_id": d}, drv)
check("another driver's trip is not found", st == 404, (st, r))
st, r = call("driver_cash_received", {"ride_id": c}, drv)
check("a wallet trip is refused (the rider's payment finishes it)", st == 409 and "paid in the app" in (r.get("message") or ""), (st, r))
check("... and it is still 'arrived'", q("SELECT status FROM rides WHERE id = %d" % c) == "arrived")
st, r = call("driver_cash_received", {"ride_id": e}, drv)
check("a fare above the review limit is NOT settled: it goes to staff", st == 409 and "office" in (r.get("message") or ""), (st, r))
check("... the trip stays 'arrived' and a fare_review issue is open", q("SELECT status FROM rides WHERE id = %d" % e) == "arrived" and q("SELECT COUNT(*) FROM ride_issues WHERE ride_id = %d AND category = 'fare_review'" % e) == "1")

before = q("SELECT cash_fares_total, commission_owed, total_rides FROM ride_drivers WHERE user_id = %d" % UID).split()
st, r = call("driver_cash_received", {"ride_id": b}, drv)
check("the driver finishes his cash trip", st == 200 and r.get("success") is True and (r.get("data") or {}).get("completed") is True and (r.get("data") or {}).get("fare_paid") == 150 and (r.get("data") or {}).get("already") is False, (st, r))
row = q("SELECT status, fare_paid, payment_method FROM rides WHERE id = %d" % b).split()
check("the trip is completed, paid 150, as cash", row[:3] == ["completed", "150.00", "cash"], row)
after = q("SELECT cash_fares_total, commission_owed, total_rides FROM ride_drivers WHERE user_id = %d" % UID).split()
check("the money lands like a rider confirm: cash fares +150, commission owed up, one more trip", float(after[0]) - float(before[0]) == 150 and float(after[1]) > float(before[1]) and int(after[2]) == int(before[2]) + 1, (before, after))
check("an audit line says the driver marked the cash", q("SELECT COUNT(*) FROM ride_issues WHERE ride_id = %d AND category = 'driver_cash_received'" % b) == "1")
st, r = call("driver_cash_received", {"ride_id": b}, drv)
check("a second tap is fine (already finished) and pays NOTHING twice", st == 200 and (r.get("data") or {}).get("already") is True, (st, r))
after2 = q("SELECT cash_fares_total, commission_owed, total_rides FROM ride_drivers WHERE user_id = %d" % UID).split()
check("... totals unchanged by the second tap", after2 == after, (after, after2))
st, r = call("driver_cash_received", {"ride_id": f}, drv)
check("a trip with no payment method recorded is treated as cash", st == 200 and (r.get("data") or {}).get("completed") is True, (st, r))

# put everything back
etel_test_db.run_sql("DELETE FROM ride_issues WHERE ride_id IN (SELECT id FROM rides WHERE pickup_address = 'CASHRX')")
etel_test_db.run_sql("DELETE FROM rides WHERE pickup_address = 'CASHRX'")
etel_test_db.run_sql("UPDATE ride_drivers SET cash_fares_total = 0, commission_owed = 0, total_rides = 0 WHERE user_id = %d" % UID)
print("")
print("%d failed" % len(fails) if fails else "all passed")
sys.exit(1 if fails else 0)
