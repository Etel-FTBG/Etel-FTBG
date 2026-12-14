# NOTE: phone prefixes 967 and 969 belong to this test (see business_logic_smoke.py for the convention).
"""Ride, Street Hail by driver code (R8): a verified online driver gets a short code (kept for good, unique); a rider NEXT to the driver links a trip with it
(fixed km or open meter); wrong codes, a far rider, an offline or busy driver, a rider with a trip open and a rider with no position are all refused and
create nothing; 8 wrong codes an hour stop the guessing; a plain rider cannot ask for a driver code; no token = refused.
Usage: php -S 127.0.0.1:8765 -t . & python3 tests/ride_hail_link_smoke.py"""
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


def rides_of(uid):
    r = etel_test_db.query_sql("SELECT id, status, driver_id, open_trip, payment_method, fare_estimate FROM rides WHERE passenger_id=%d ORDER BY id" % int(uid))
    return r or []


etel_test_db.run_sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%' OR identifier LIKE 'hail%'")
ra, raid = reg("+251967" + str(N).zfill(6), "customer", "Hail Rider A")
rb, rbid = reg("+251967" + str(N + 1).zfill(6), "customer", "Hail Rider B")
rc, rcid = reg("+251967" + str(N + 2).zfill(6), "customer", "Hail Rider C")
d1, d1id = reg("+251969" + str(N).zfill(6), "courier", "Hail Driver One")
d2, d2id = reg("+251969" + str(N + 1).zfill(6), "courier", "Hail Driver Two")
call("driver_get_profile", {}, token=d1); call("driver_get_profile", {}, token=d2)
if not (raid and rbid and rcid and d1id and d2id) or etel_test_db.query_sql("SELECT 1") is None or not etel_test_db.onboard_driver(d1id):
    print("  SKIP: no test database or the driver cannot be onboarded here")
    sys.exit(0)
etel_test_db.onboard_driver(d2id)
etel_test_db.run_sql("UPDATE ride_drivers SET hail_code=NULL WHERE user_id IN (%d,%d)" % (d1id, d2id)) if etel_test_db.query_sql("SHOW COLUMNS FROM ride_drivers LIKE 'hail_code'") else None
LAT, LNG = 7.0510, 38.4910

# the driver code
c, r = call("driver_hail_code", {})
check("no token is refused", c in (401, 403), (c, r))
c, r = call("driver_hail_code", {}, token=ra)
check("a plain rider cannot get a driver code", c in (403, 401) and not (r.get("data") or {}).get("code"), (c, r))
c, r = call("driver_hail_code", {}, token=d1)
code1 = (r.get("data") or {}).get("code", "")
check("the driver gets a 4-character code", c == 200 and len(code1) == 4 and all(ch in "23456789ABCDEFGHJKMNPQRSTUVWXYZ" for ch in code1), r)
check("the code comes with the sticker link", (r.get("data") or {}).get("link") == "https://ride.etel.et/?hail=" + code1, r)
c, r = call("driver_hail_code", {}, token=d1)
check("the same driver always gets the same code", (r.get("data") or {}).get("code") == code1, r)
c, r = call("driver_hail_code", {}, token=d2)
code2 = (r.get("data") or {}).get("code", "")
check("a second driver gets a different code", len(code2) == 4 and code2 != code1, (code1, code2))

# offline driver
call("driver_go_offline", {}, token=d1)
c, r = call("ride_hail_link", {"code": code1, "km": 5, "lat": LAT, "lng": LNG}, token=ra)
check("an offline driver cannot be linked", c == 409 and (r.get("reason") or (r.get("data") or {}).get("reason")) == "driver_offline" and not rides_of(raid), (c, r))
c, r = call("driver_go_online", {"lat": LAT, "lng": LNG}, token=d1)
check("the driver goes online", c == 200 and r.get("success") is True, r)

# refusals that create nothing
c, r = call("ride_hail_link", {"code": code1, "km": 5}, token=ra)
check("no position = refused", c == 400 and not rides_of(raid), (c, r))
c, r = call("ride_hail_link", {"code": code1, "km": 5, "lat": 7.0600, "lng": 38.5000}, token=ra)
check("a rider 1.4 km away is refused", c == 409 and not rides_of(raid), (c, r))
c, r = call("ride_hail_link", {"code": "ZZZZ", "km": 5, "lat": LAT, "lng": LNG}, token=ra)
check("a code nobody owns = not found", c == 404 and not rides_of(raid), (c, r))
c, r = call("ride_hail_link", {"code": "12", "km": 5, "lat": LAT, "lng": LNG}, token=ra)
check("something that is not a code = refused", c == 400 and not rides_of(raid), (c, r))
c, r = call("ride_hail_link", {"code": code1, "km": 5, "lat": LAT, "lng": LNG})
check("linking with no token is refused", c in (401, 403), (c, r))

# the good link: fixed km, typed in small letters with a space, as a person would
typed = (code1[:2] + " " + code1[2:]).lower()
c, r = call("ride_hail_link", {"code": typed, "km": 5, "lat": LAT, "lng": LNG}, token=ra)
d = r.get("data") or {}
check("a rider next to the driver links a trip", c == 200 and d.get("ride_id") and d.get("driver_name") == "Hail Driver One", (c, r))
rows = rides_of(raid)
check("one accepted cash ride exists for that driver with a fare", len(rows) == 1 and rows[0][1] == "accepted" and int(rows[0][2]) == d1id and rows[0][4] == "cash" and float(rows[0][5]) > 0 and int(rows[0][3]) == 0, rows)
c, r = call("my_active_ride", {}, token=ra)
check("the rider's own active ride is the linked trip", c == 200 and (r.get("data") or {}).get("id") == d.get("ride_id"), r)
c, r = call("driver_get_profile", {}, token=d1)

# busy driver, busy rider
c, r = call("ride_hail_link", {"code": code1, "km": 5, "lat": LAT, "lng": LNG}, token=rb)
check("a driver on a trip cannot be linked again", c == 409 and not rides_of(rbid), (c, r))
call("driver_go_online", {"lat": LAT, "lng": LNG}, token=d2)
c, r = call("ride_hail_link", {"code": code2, "km": 3, "lat": LAT, "lng": LNG}, token=ra)
check("a rider with a trip open cannot link another", c == 409 and len(rides_of(raid)) == 1, (c, r))

# open meter (no km)
c, r = call("ride_hail_link", {"code": code2, "lat": LAT, "lng": LNG}, token=rb)
d = r.get("data") or {}
rows = rides_of(rbid)
check("no km = an open-meter trip", c == 200 and d.get("open_trip") == 1 and len(rows) == 1 and int(rows[0][3]) == 1, (c, r, rows))

# guessing: 8 wrong codes an hour, then 429
etel_test_db.run_sql("DELETE FROM login_attempts WHERE identifier LIKE 'hailcode:%'")
last = 0
for i in range(10):
    last, _ = call("ride_hail_link", {"code": "Q%dQ%d" % (2 + i % 7, 3 + i % 6), "km": 5, "lat": LAT, "lng": LNG}, token=rc)
check("after 8 wrong codes the guessing is stopped (429)", last == 429, last)
check("the stopped rider has no trip", not rides_of(rcid), rides_of(rcid))

etel_test_db.run_sql("DELETE FROM rides WHERE passenger_id IN (%d,%d,%d)" % (raid, rbid, rcid))
etel_test_db.run_sql("DELETE FROM login_attempts WHERE identifier LIKE 'hail%'")
if FAIL:
    print("FAILED: " + ", ".join(FAIL)); sys.exit(1)
print("ALL OK")
