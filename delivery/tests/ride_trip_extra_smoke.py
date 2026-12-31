"""
The facts on a running trip that the native Driver shows (lib/ride_trip_extra.php, in the active trip of driver_get_profile):
the seconds since the start by the server's own clock, the amount to collect after End trip, and "this is a group trip".
Also: after End trip on a trip with an agreed price the amount to collect is that price, the same one the server settles.

Needs the running API (php -S ... -t .) and a throwaway test database. Skips cleanly without a database.
"""
import json
import os
import sys
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

API_URL = os.environ.get("ETEL_API_URL", "http://127.0.0.1:8765/api/boot.php")
TAIL = str(int(time.time()))[-6:]
fails = []


def check(name, cond, detail=""):
    print(("  PASS  " if cond else "  FAIL  ") + name + ("" if cond else "  -> " + str(detail)))
    if not cond:
        fails.append(name)


def call(action, body=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(API_URL, data=json.dumps(dict(body or {}, action=action)).encode(), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as f:
            return f.status, json.loads(f.read().decode())
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode())
        except Exception:
            return e.code, {}


def data(res):
    return res.get("data") or {}


def sql(text):
    return etel_test_db.run_sql(text)


ok, why = sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("facts on the running trip")
people = []
for i, role in enumerate(("customer", "courier")):
    st, res = call("register", {"name": "Trip Person %d" % i, "phone": "+25190%d%s" % (i + 4, TAIL), "password": "test1234", "role": role})
    people.append((data(res).get("token"), int(data(res).get("user_id") or 0)))
(rider, rider_id), (drv, drv_id) = people
if not (rider and drv):
    check("test users registered", False, people)
    sys.exit(1)
call("driver_get_profile", {}, drv)
if not etel_test_db.onboard_driver(drv_id):
    print("SKIP: cannot mark the driver onboarded in the test database")
    sys.exit(0)
sql("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('ride_offer_wave_secs', 0, 'test') ON DUPLICATE KEY UPDATE rule_value=0")
call("driver_go_online", {"lat": 7.05, "lng": 38.49}, drv)
call("ride_get_profile", {}, rider)


def active():
    st, res = call("driver_get_profile", {}, drv)
    return data(res).get("active_ride") or {}


def book():
    st, est = call("ride_estimate_fare", {"distance_km": 2.6, "vehicle_type": "bajaj"}, rider)
    st, res = call("book_ride", {"pickup_lat": 7.05, "pickup_lng": 38.49, "dropoff_lat": 7.09, "dropoff_lng": 38.52, "payment_method": "cash",
                                 "quote_token": data(est).get("quote_token")}, rider)
    rid = int(data(res).get("request_id") or 0)
    st, res = call("driver_accept_ride", {"request_id": rid}, drv)
    return rid, res


rid, res = book()
a = active()
check("the driver has the trip", rid > 0 and int(a.get("id") or 0) == rid, res)
check("before the start: no trip time and no amount", "trip_s" not in a and "cash_due" not in a, sorted(a))
sql("UPDATE rides SET ride_pin=NULL WHERE id=%d" % rid)
sql("UPDATE rides SET pickup_address='Street hail' WHERE id=%d" % rid)   # no PIN: this test is about what comes after
st, res = call("driver_start_ride", {"ride_id": rid}, drv)
check("started", st == 200, (st, res))
a = active()
check("time of the trip: from 0", isinstance(a.get("trip_s"), int) and 0 <= a["trip_s"] <= 20, a.get("trip_s"))
sql("UPDATE rides SET started_at=DATE_SUB(started_at, INTERVAL 492 SECOND) WHERE id=%d" % rid)
a = active()
check("counted by the server", 492 <= a.get("trip_s", 0) <= 515, a.get("trip_s"))
check("a price of the server, no amount to collect yet, not a group", float(a.get("fare_total") or 0) > 0 and "cash_due" not in a and a.get("is_group") is False, (a.get("fare_total"), a.get("is_group")))

sql("UPDATE rides SET agreed_fare=305, traveled_km=2.4 WHERE id=%d" % rid)
st, res = call("driver_arrived", {"ride_id": rid}, drv)
check("End trip bills the agreed price", st == 200 and float(data(res).get("fare") or 0) == 305, (st, data(res).get("fare")))
a = active()
check("collect: the agreed price", a.get("status") == "arrived" and float(a.get("cash_due") or 0) == 305 and float(a.get("fare_final") or 0) == 305, (a.get("cash_due"), a.get("fare_final"), a.get("fare_total")))
t1 = a.get("trip_s", 0)
time.sleep(2)
check("the time stops at End trip", 492 <= t1 <= 520 and active().get("trip_s") == t1, t1)
st, res = call("driver_cash_received", {"ride_id": rid}, drv)
check("the server settles exactly that amount", st == 200 and float(data(res).get("fare_paid") or 0) == 305, (st, res))
check("and the driver has no trip any more", not active())
st, res = call("rate_rider", {"ride_id": rid, "rating": 5}, drv)
check("then the rider can be rated", st == 200, (st, res))

rid2, res = book()
sql("UPDATE rides SET pickup_address='Street hail' WHERE id=%d" % rid2)
call("driver_start_ride", {"ride_id": rid2}, drv)
call("driver_group_mine", {}, drv)
ok, why = sql("INSERT INTO ride_groups (creator_id, ride_id, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, status, expires_at, created_at) "
              "VALUES (%d, %d, 7.05, 38.49, 7.09, 38.52, 'booked', NOW(), NOW())" % (rider_id, rid2))
check("test group made", ok, str(why)[:200])
if ok:
    gid = etel_test_db.query_text("SELECT MAX(id) FROM ride_groups")[1].strip()
    sql("CREATE TABLE IF NOT EXISTS ride_group_payments (id INT AUTO_INCREMENT PRIMARY KEY, group_id INT NOT NULL, user_id INT NOT NULL, amount DECIMAL(10,2) NOT NULL, tx_ref VARCHAR(64) NOT NULL, created_at DATETIME NOT NULL, UNIQUE KEY uq_rgp_member (group_id, user_id), UNIQUE KEY uq_rgp_tx (tx_ref))")
    sql("INSERT INTO ride_group_payments (group_id, user_id, amount, tx_ref, created_at) VALUES (%s, %d, 60, 'TX%s', NOW())" % (gid, rider_id, TAIL))
    check("a group trip says so", active().get("is_group") is True, active().get("is_group"))
    sql("UPDATE rides SET agreed_fare=200, traveled_km=2.4 WHERE id=%d" % rid2)
    st, res = call("driver_arrived", {"ride_id": rid2}, drv)
    check("group: the answer to End trip already has the cash part", float(data(res).get("cash_due") or 0) == 140 and data(res).get("is_group") is True, data(res))
    a = active()
    check("group: a share paid by wallet is not collected in cash", float(a.get("fare_final") or 0) == 200 and float(a.get("cash_due") or 0) == 140, (a.get("fare_final"), a.get("cash_due")))
    sql("DELETE FROM ride_group_payments WHERE group_id=%s" % gid)
    sql("DELETE FROM ride_groups WHERE id=%s" % gid)
sql("UPDATE rides SET status='cancelled' WHERE id=%d" % rid2)
call("driver_go_offline", {}, drv)

print("FAILED: %d" % len(fails) if fails else "all passed")
sys.exit(1 if fails else 0)
