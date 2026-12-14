# NOTE: phone prefixes 953 and 963 belong to this test (see business_logic_smoke.py for the convention).
"""Ride History (ride_history): every trip carries the pickup and drop-off coordinates so the app can "Book again" in one tap for ANY past trip;
a rider sees only their own trips (the other rider's coordinates never leak); no token = refused.
Usage: php -S 127.0.0.1:8765 -t . & python3 tests/ride_history_coords_smoke.py"""
import json
import sys
import time
import urllib.error
import urllib.request

import etel_test_db

API_URL = "http://127.0.0.1:8765/api/boot.php"
SUFFIX = str(int(time.time()))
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


def reg(phone, name):
    _, r = call("register", {"name": name, "phone": phone, "password": "testpass123", "role": "customer"})
    d = r.get("data") or {}
    return d.get("token"), d.get("user_id")


etel_test_db.run_sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%'")
a, aid = reg("+251953" + SUFFIX[-6:], "History A")
b, bid = reg("+251963" + SUFFIX[-6:], "History B")
if not (aid and bid) or etel_test_db.query_sql("SELECT 1") is None:
    print("  SKIP: no test database here")
    sys.exit(0)
# a fresh test database gets these two columns only when a trip is first booked (RideController schema step); ride_history reads them
etel_test_db.run_sql("ALTER TABLE rides ADD COLUMN IF NOT EXISTS open_trip TINYINT(1) NOT NULL DEFAULT 0")
etel_test_db.run_sql("ALTER TABLE rides ADD COLUMN IF NOT EXISTS traveled_km DECIMAL(8,3) NOT NULL DEFAULT 0")
etel_test_db.run_sql("ALTER TABLE ride_drivers ADD COLUMN IF NOT EXISTS vehicle_type VARCHAR(20) DEFAULT 'bajaj'")
etel_test_db.run_sql("ALTER TABLE ride_drivers ADD COLUMN IF NOT EXISTS vehicle_color VARCHAR(30) DEFAULT NULL")
ins = ("INSERT INTO rides (passenger_id, pickup_address, dropoff_address, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, status, fare_final, fare_paid, created_at, completed_at) "
       "VALUES (%d, '%s', '%s', %s, %s, %s, %s, '%s', %s, %s, NOW(), NOW())")
etel_test_db.run_sql(ins % (aid, "A Campus", "A Resort", "7.0621000", "38.4763000", "7.0700000", "38.4900000", "completed", 305, 305))
etel_test_db.run_sql(ins % (aid, "A Home", "A Bus station", "7.0500000", "38.4700000", "7.0450000", "38.4800000", "cancelled", 90, 0))
etel_test_db.run_sql(ins % (aid, "A NoCoords", "A Nowhere", "NULL", "NULL", "NULL", "NULL", "completed", 50, 50))
etel_test_db.run_sql(ins % (bid, "B Secret", "B Secret Drop", "7.1111111", "38.2222222", "7.3333333", "38.4444444", "completed", 120, 120))

s, r = call("ride_history", {}, a)
rows = ((r.get("data") or {}).get("rides")) or []
by = {x.get("pickup_address"): x for x in rows}
check("the rider gets their own 3 trips", s == 200 and len(rows) == 3, (s, len(rows)))
done = by.get("A Campus") or {}
check("a done trip carries the pickup coordinates", abs(float(done.get("pickup_lat", 0)) - 7.0621) < 1e-6 and abs(float(done.get("pickup_lng", 0)) - 38.4763) < 1e-6, done)
check("a done trip carries the drop-off coordinates", abs(float(done.get("dropoff_lat", 0)) - 7.07) < 1e-6 and abs(float(done.get("dropoff_lng", 0)) - 38.49) < 1e-6, done)
can = by.get("A Home") or {}
check("a cancelled trip carries coordinates too and is still not charged", abs(float(can.get("dropoff_lat", 0)) - 7.045) < 1e-6 and can.get("not_charged") is True and float(can.get("fare_final", 1)) == 0, can)
nc = by.get("A NoCoords") or {}
check("a trip without coordinates answers null (the app hides Book again for it)", "dropoff_lat" in nc and nc.get("dropoff_lat") is None and nc.get("pickup_lat") is None, nc)
check("the other rider's trip and coordinates never appear", "B Secret" not in by and "7.1111111" not in json.dumps(r) and "7.3333333" not in json.dumps(r), list(by))
s2, r2 = call("ride_history", {}, b)
rows2 = ((r2.get("data") or {}).get("rides")) or []
check("rider B sees only B's trip with B's coordinates", len(rows2) == 1 and abs(float(rows2[0].get("dropoff_lat", 0)) - 7.3333333) < 1e-6, rows2)
s3, _ = call("ride_history", {})
check("no token = refused", s3 in (401, 403), s3)

etel_test_db.run_sql("DELETE FROM rides WHERE passenger_id IN (%d, %d)" % (aid, bid))
print("FAILED: " + ", ".join(FAIL) if FAIL else "ALL OK")
sys.exit(1 if FAIL else 0)
