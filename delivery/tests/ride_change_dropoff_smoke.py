# NOTE: phone prefixes 937 and 938 belong to this test (see business_logic_smoke.py for the convention).
"""Ride, Change drop-off (R11): the rider of a trip that is under way (driver on the way or on the trip, cash, no open meter, no agreed price) can PREVIEW the new price
for a new drop-off (nothing saved) and then CONFIRM it with the price they were shown (saved: drop-off, distance and quote); a stranger, a wrong state, an open meter trip, an agreed price,
a wallet trip, a place on top of the pickup, a missing place and a price that moved are all refused and change nothing.
Usage: php -S 127.0.0.1:8765 -t . & python3 tests/ride_change_dropoff_smoke.py"""
import json
import sys
import time
import urllib.error
import urllib.request

import etel_test_db

API_URL = "http://127.0.0.1:8765/api/boot.php"
SUFFIX = str(int(time.time()))
N = int(SUFFIX[-6:])
FAIL = []


def call(action, body=None, token=None):
    body = dict(body or {}); body["action"] = action
    headers = {"Content-Type": "application/json"}
    if token: headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(API_URL, data=json.dumps(body).encode(), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=20) as f: return f.status, json.loads(f.read().decode())
    except urllib.error.HTTPError as e:
        try: return e.code, json.loads(e.read().decode())
        except Exception: return e.code, {"success": False}


def check(n, c, d=""):
    print(("  OK   " if c else "  FAIL ") + n + ("" if c else "  " + str(d)))
    if not c: FAIL.append(n)


def reg(phone, role, name):
    _, r = call("register", {"name": name, "phone": phone, "password": "testpass123", "role": role})
    d = r.get("data") or {}
    return d.get("token"), d.get("user_id")


etel_test_db.run_sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%' OR identifier LIKE 'chdrop:%'")
ra, raid = reg("+251937" + str(N).zfill(6), "customer", "Drop Rider A")
rb, rbid = reg("+251937" + str(N + 1).zfill(6), "customer", "Drop Rider B")
dr, drid = reg("+251938" + str(N).zfill(6), "courier", "Drop Driver")
if not (raid and rbid and drid) or etel_test_db.query_sql("SELECT 1") is None:
    print("  SKIP: no test database here")
    sys.exit(0)
for sql in ("ALTER TABLE rides ADD COLUMN IF NOT EXISTS open_trip TINYINT(1) NOT NULL DEFAULT 0", "ALTER TABLE rides ADD COLUMN IF NOT EXISTS traveled_km DECIMAL(8,3) NOT NULL DEFAULT 0",
            "ALTER TABLE rides ADD COLUMN IF NOT EXISTS vehicle_type VARCHAR(20) DEFAULT 'bajaj'", "ALTER TABLE rides ADD COLUMN IF NOT EXISTS surge_applied TINYINT(1) NOT NULL DEFAULT 0"):
    etel_test_db.run_sql(sql)
call("ride_status", {}, token=ra)   # makes the lazy columns (rider_offer, agreed_fare) on a fresh database
P_LAT, P_LNG = "7.0621000", "38.4763000"
D_LAT, D_LNG = "7.0700000", "38.4900000"      # about 1.7 km from the pickup
N_LAT, N_LNG = 7.0900000, 38.5200000          # a farther place, about 5.5 km


def mk(pid, status="in_progress", pm="cash", open_trip=0, offer="NULL"):
    etel_test_db.run_sql("INSERT INTO rides (passenger_id, driver_id, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, pickup_address, dropoff_address, distance_km, fare_estimate, fare_final, payment_method, status, open_trip, vehicle_type, created_at) "
                         "VALUES (%d, %d, %s, %s, %s, %s, 'Tecno Campus', 'Haile Resort', 1.7, 80, 80, '%s', '%s', %d, 'bajaj', NOW())" % (pid, drid, P_LAT, P_LNG, D_LAT, D_LNG, pm, status, open_trip))
    r = etel_test_db.query_sql("SELECT MAX(id) FROM rides WHERE passenger_id=%d" % pid)
    rid = int(r[0][0])
    if offer != "NULL":
        etel_test_db.run_sql("UPDATE rides SET rider_offer=%s WHERE id=%d" % (offer, rid))
    return rid


def row(rid):
    r = etel_test_db.query_sql("SELECT dropoff_lat, dropoff_address, distance_km, fare_estimate, fare_final FROM rides WHERE id=%d" % rid)
    return r[0] if r else None


body = lambda rid, **k: dict({"ride_id": rid, "dropoff_lat": N_LAT, "dropoff_lng": N_LNG, "dropoff_addr": "Bus station"}, **k)
ride = mk(raid)
c, r = call("ride_change_dropoff", body(ride))
check("no token is refused", c in (401, 403), (c, r))
c, r = call("ride_change_dropoff", body(ride), token=rb)
check("another rider's trip is not found", c == 404, (c, r))
c, r = call("ride_change_dropoff", {"ride_id": ride}, token=ra)
check("no new place is refused", c == 400, (c, r))
c, r = call("ride_change_dropoff", body(mk(raid, "searching")), token=ra)
check("a trip still searching is refused (wrong_state)", c == 409 and r.get("reason") == "wrong_state", (c, r))
c, r = call("ride_change_dropoff", body(mk(raid, "completed")), token=ra)
check("a finished trip is refused (wrong_state)", c == 409 and r.get("reason") == "wrong_state", (c, r))
c, r = call("ride_change_dropoff", body(mk(raid, open_trip=1)), token=ra)
check("an open meter trip is refused (open_meter)", c == 409 and r.get("reason") == "open_meter", (c, r))
c, r = call("ride_change_dropoff", body(mk(raid, offer="95")), token=ra)
check("a trip with an agreed price is refused (agreed_price)", c == 409 and r.get("reason") == "agreed_price", (c, r))
c, r = call("ride_change_dropoff", body(mk(raid, pm="wallet")), token=ra)
check("a wallet trip is refused (not_cash)", c == 409 and r.get("reason") == "not_cash", (c, r))
c, r = call("ride_change_dropoff", body(ride, dropoff_lat=7.0621500, dropoff_lng=38.4763100), token=ra)
check("a place on top of the pickup is refused (too_close)", c == 422 and r.get("reason") == "too_close", (c, r))
before = row(ride)

c, r = call("ride_change_dropoff", body(ride), token=ra)
d = r.get("data") or {}
check("preview: the new price is higher than the old 80 and the difference is right", c == 200 and d.get("changed") is False and d.get("old_fare") == 80 and d.get("new_fare", 0) > 80 and d.get("diff") == d.get("new_fare") - 80, (c, r))
check("preview: nothing was saved", row(ride) == before, (row(ride), before))
newfare = d.get("new_fare")
c, r = call("ride_change_dropoff", body(ride, confirm=True, expect_fare=(newfare or 0) + 10), token=ra)
check("confirm with a price that is not the one shown is refused (price_moved) and shows the real price", c == 409 and r.get("reason") == "price_moved" and r.get("new_fare") == newfare, (c, r))
check("price_moved: nothing was saved", row(ride) == before)
c, r = call("ride_change_dropoff", body(ride, confirm=True), token=ra)
check("confirm without the price shown is refused", c == 409, (c, r))
c, r = call("ride_change_dropoff", body(ride, confirm=True, expect_fare=newfare), token=ra)
d = r.get("data") or {}
check("confirm with the shown price: changed", c == 200 and d.get("changed") is True and d.get("new_fare") == newfare, (c, r))
now = row(ride)
check("saved: the new place, the address, the distance and the new quote (estimate and final)", now and now[1] == "Bus station" and float(now[0]) == N_LAT and float(now[2]) > 1.7 and float(now[3]) == newfare and float(now[4]) == newfare, now)
c, r = call("ride_change_dropoff", body(ride, dropoff_lat=7.0750, dropoff_lng=38.4950), token=ra)
d = r.get("data") or {}
check("a second preview works and is based on the new quote", c == 200 and d.get("old_fare") == newfare, (c, r))

print("")
if FAIL:
    print("FAILED: %d" % len(FAIL)); sys.exit(1)
print("ALL OK")
