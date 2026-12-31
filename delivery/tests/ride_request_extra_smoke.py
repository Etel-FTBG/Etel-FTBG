"""
The facts on a request that the native Driver shows (lib/ride_request_extra.php): the seconds left by the server's own
clock, cash or wallet, the stars and the finished trips of the rider. A trip booked for someone else shows no stars and no
trips. And a request that is over cannot be accepted.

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


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("facts on a new request")
etel_test_db.run_sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%'")   # earlier smokes in the same run use up the sign-up limit
people = []
for i, role in enumerate(("customer", "customer", "courier")):
    st, res = call("register", {"name": "Extra Person %d" % i, "phone": "+25197%d%s" % (i, TAIL), "password": "test1234", "role": role})
    people.append((data(res).get("token"), data(res).get("user_id")))
(rider, rider_id), (rider2, rider2_id), (drv, drv_id) = people
if not (rider and rider2 and drv):
    check("test users registered", False, people)
    sys.exit(1)
call("driver_get_profile", {}, drv)
if not etel_test_db.onboard_driver(drv_id):
    print("SKIP: cannot mark the driver onboarded in the test database")
    sys.exit(0)
etel_test_db.run_sql("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('ride_offer_wave_secs', 0, 'test') ON DUPLICATE KEY UPDATE rule_value=0")
call("driver_go_online", {"lat": 7.05, "lng": 38.49}, drv)


def book(tok, **more):
    st, est = call("ride_estimate_fare", {"distance_km": 2.6, "vehicle_type": "bajaj"}, tok)
    st, res = call("book_ride", dict({"pickup_lat": 7.05, "pickup_lng": 38.49, "dropoff_lat": 7.09, "dropoff_lng": 38.52, "payment_method": "cash",
                                      "quote_token": data(est).get("quote_token")}, **more), tok)
    return int(data(res).get("request_id") or 0), res


def seen(rid):
    st, res = call("driver_get_nearby_requests", {}, drv)
    return next((r for r in data(res).get("requests") or [] if int(r["id"]) == rid), None), res


rid, res = book(rider)
check("a trip is booked", rid > 0, res)
r, res = seen(rid)
check("the driver sees it", r is not None, res)
r = r or {}
check("seconds left: a whole number near 10 minutes", isinstance(r.get("left_s"), int) and 0 < r["left_s"] <= 3600, r.get("left_s"))
check("cash or wallet", r.get("payment_method") == "cash", r)
check("a new rider: no stars", "rider_rating" not in r and not r.get("rider_trips"), r)
check("the account of the rider is not in the answer", "passenger_id" not in r and "passenger_phone" not in r, sorted(r))

etel_test_db.run_sql("UPDATE rides SET expires_at=DATE_SUB(expires_at, INTERVAL %d SECOND) WHERE id=%d" % (int(r.get("left_s") or 0) - 42, rid))   # the test's own SQL has another time zone than the app
r, _ = seen(rid)
check("the seconds follow the end time of the server", r and 35 <= r["left_s"] <= 42, r and r.get("left_s"))

call("ride_get_profile", {}, rider)
etel_test_db.run_sql("ALTER TABLE users ADD COLUMN rider_rating_sum INT UNSIGNED DEFAULT 0")
etel_test_db.run_sql("ALTER TABLE users ADD COLUMN rider_rating_count INT UNSIGNED DEFAULT 0")
etel_test_db.run_sql("UPDATE users SET rider_rating_sum=14, rider_rating_count=3 WHERE id IN (%d,%d)" % (int(rider_id), int(rider2_id)))
etel_test_db.run_sql("INSERT INTO rides (passenger_id, status, vehicle_type, created_at) VALUES (%d,'completed','bajaj',NOW()),(%d,'completed','bajaj',NOW()),(%d,'cancelled','bajaj',NOW())" % ((int(rider_id),) * 3))
r, _ = seen(rid)
check("stars and finished trips of the rider", r and float(r.get("rider_rating", 0)) == 4.7 and r.get("rider_trips") == 2, r)

rid2, res = book(rider2, for_name="Abebe Test", for_phone="0911000000")
r, _ = seen(rid2)
check("booked for someone else: no stars and no trips of the account", r is not None and "rider_rating" not in r and "rider_trips" not in r and r.get("payment_method") == "cash", r or res)

etel_test_db.run_sql("UPDATE rides SET expires_at=DATE_SUB(expires_at, INTERVAL 60 SECOND) WHERE id=%d" % rid)
r, _ = seen(rid)
check("over: not in the list any more", r is None, r)
st, res = call("driver_accept_ride", {"request_id": rid}, drv)
check("and it cannot be accepted: 409", st == 409, (st, res))
st, res = call("driver_accept_ride", {"request_id": rid2}, drv)
check("the other one can", st == 200 and int(data(res).get("id") or 0) == rid2, (st, res))
call("driver_cancel_ride", {"ride_id": rid2}, drv)
call("driver_go_offline", {}, drv)
etel_test_db.run_sql("UPDATE rides SET status='cancelled' WHERE id IN (%d,%d)" % (rid, rid2))

etel_test_db.run_sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%'")
print("FAILED: %d" % len(fails) if fails else "all passed")
sys.exit(1 if fails else 0)
