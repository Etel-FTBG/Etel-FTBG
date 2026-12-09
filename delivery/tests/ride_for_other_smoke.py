# NOTE: phone prefixes 957/958 belong to this test (see business_logic_smoke.py for the convention).
"""Book a ride for someone else: book_ride with for_name/for_phone, then the driver offer and the driver trip card show that person.
Usage: php -S 127.0.0.1:8765 -t . & python3 tests/ride_for_other_smoke.py"""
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
        with urllib.request.urlopen(req, timeout=15) as f: return f.status, json.loads(f.read().decode())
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


ct, _ = reg("+251957" + SUFFIX[-6:], "customer", "Dagi Booker")
dt, did = reg("+251958" + SUFFIX[-6:], "courier", "Ride Driver")
call("driver_get_profile", {}, token=dt)
onb = bool(did) and etel_test_db.onboard_driver(did)
call("driver_go_online", {"lat": 7.05, "lng": 38.49}, token=dt)
_, est = call("ride_estimate_fare", {"distance_km": 2.6, "vehicle_type": "bajaj"}, token=ct)
qt = (est.get("data") or {}).get("quote_token")
_, r = call("book_ride", {"pickup_lat": 7.05, "pickup_lng": 38.49, "dropoff_lat": 7.07, "dropoff_lng": 38.5, "payment_method": "cash",
                          "quote_token": qt, "for_name": "  Meron <b>Tadesse</b> ", "for_phone": "0912 345 678"}, token=ct)
check("book_ride with for_name succeeds", r.get("success") is True, r)
rid = (r.get("data") or {}).get("request_id")
_, n = call("driver_get_nearby_requests", {"lat": 7.05, "lng": 38.49}, token=dt)
rows = n.get("data") or []
rows = rows if isinstance(rows, list) else (rows.get("requests") or [])
mine = [x for x in rows if x.get("id") == rid]
if onb and mine:
    check("driver offer shows the person who rides", "Meron" in str(mine[0].get("passenger_name")) and "Dagi" in str(mine[0].get("passenger_name")), mine[0])
else:
    print("  SKIP driver offer (driver not onboarded or no offer in this database)")
_, a = call("driver_accept_ride", {"request_id": rid}, token=dt)
if onb:
    check("driver_accept_ride succeeds", a.get("success") is True, a)
    ride = (a.get("data") or {})
    ride = ride.get("ride") or ride
    check("trip card shows the person and their phone", "Meron Tadesse" in str(ride.get("passenger_name")) and ride.get("passenger_phone") == "0912345678", ride.get("passenger_name"))
_, p = call("my_active_ride", {}, token=ct)
pr = p.get("data") or {}
check("the booker still sees their own ride, with the saved name", pr.get("for_name") == "Meron Tadesse", pr.get("for_name"))
call("cancel_ride", {"id": rid}, token=ct)
_, r2 = call("ride_estimate_fare", {"distance_km": 2.6, "vehicle_type": "bajaj"}, token=ct)
_, r3 = call("book_ride", {"pickup_lat": 7.05, "pickup_lng": 38.49, "dropoff_lat": 7.07, "dropoff_lng": 38.5, "payment_method": "cash",
                           "quote_token": (r2.get("data") or {}).get("quote_token")}, token=ct)
check("a normal booking still works", r3.get("success") is True, r3)
call("cancel_ride", {"id": (r3.get("data") or {}).get("request_id")}, token=ct)
print("FAILED: %d" % len(FAIL))
sys.exit(1 if FAIL else 0)
