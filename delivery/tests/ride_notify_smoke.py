# NOTE: phone prefixes 950 and 960 belong to this test (see business_logic_smoke.py for the convention).
"""Ride, "Notify me when a driver is free": a rider asks; ONE request stays open (a new ask replaces the old); when a driver goes online NEAR
the pickup that rider's request becomes 'sent' exactly once; a rider far away, a cancelled request and an expired request are not sent;
a rider who already has a trip cannot ask; no token = refused.
Usage: php -S 127.0.0.1:8765 -t . & python3 tests/ride_notify_smoke.py"""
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


def reg(phone, role, name):
    _, r = call("register", {"name": name, "phone": phone, "password": "testpass123", "role": role})
    d = r.get("data") or {}
    return d.get("token"), d.get("user_id")


def st(uid):
    r = etel_test_db.query_sql("SELECT status FROM ride_notify_me WHERE user_id=%d ORDER BY id" % int(uid))
    return [x[0] for x in (r or [])]


def wait_status(uid, want, tries=12):
    for _ in range(tries):
        if want in st(uid): return True
        time.sleep(0.5)
    return False


etel_test_db.run_sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%'")   # the full run signs up many people from one address
near, nid = reg("+251950" + SUFFIX[-6:], "customer", "Notify Near")
dt, did = reg("+251960" + SUFFIX[-6:], "courier", "Notify Driver")
call("driver_get_profile", {}, token=dt)
if not (did and etel_test_db.onboard_driver(did)) or etel_test_db.query_sql("SELECT 1") is None:
    print("  SKIP: no test database or the driver cannot be onboarded here")
    sys.exit(0)
call("driver_go_offline", {}, token=dt)

c, r = call("ride_notify_status", {}, token=near)
check("before asking, nothing is waiting", c == 200 and (r.get("data") or {}).get("waiting") is False, r)
c, r = call("ride_notify_me", {"pickup_lat": 7.05, "pickup_lng": 38.49, "lang": "en"})
check("no token is refused", c in (401, 403), (c, r))
c, r = call("ride_notify_me", {"pickup_lat": 7.05, "pickup_lng": 38.49, "lang": "en"}, token=near)
check("asking works and says it waits", c == 200 and (r.get("data") or {}).get("waiting") is True and bool((r.get("data") or {}).get("expires_at")), r)
call("ride_notify_me", {"pickup_lat": 7.05, "pickup_lng": 38.49, "lang": "am"}, token=near)
check("asking twice keeps ONE open request", st(nid).count("open") == 1 and st(nid).count("cancelled") == 1, st(nid))
c, r = call("ride_notify_status", {}, token=near)
check("status says waiting now", (r.get("data") or {}).get("waiting") is True, r)

c, r = call("driver_go_online", {"lat": 7.051, "lng": 38.491}, token=dt)
check("the driver goes online", c == 200 and r.get("success") is True, r)
check("the rider NEAR the driver is marked sent", wait_status(nid, "sent"), st(nid))
call("driver_go_offline", {}, token=dt)
call("driver_go_online", {"lat": 7.051, "lng": 38.491}, token=dt)
time.sleep(2)
check("a second driver event does not send again", st(nid).count("sent") == 1, st(nid))
c, r = call("ride_notify_status", {}, token=near)
check("after it is sent nothing is waiting", (r.get("data") or {}).get("waiting") is False, r)

# the same rider now asks from 250 km away: a driver in Hawassa does not wake it
call("ride_notify_me", {"pickup_lat": 9.03, "pickup_lng": 38.74, "lang": "en"}, token=near)
call("driver_go_offline", {}, token=dt)
call("driver_go_online", {"lat": 7.051, "lng": 38.491}, token=dt)
time.sleep(2)
check("a rider 250 km away is still waiting (not sent)", st(nid)[-1] == "open" and st(nid).count("sent") == 1, st(nid))

# cancel: no push, not sent
c, r = call("ride_notify_cancel", {}, token=near)
check("cancel works", c == 200 and (r.get("data") or {}).get("waiting") is False, r)
call("driver_go_offline", {}, token=dt)
call("driver_go_online", {"lat": 9.031, "lng": 38.741}, token=dt)
time.sleep(2)
check("a cancelled request is never sent", st(nid)[-1] == "cancelled" and st(nid).count("sent") == 1, st(nid))

# expired: not sent
call("ride_notify_me", {"pickup_lat": 9.03, "pickup_lng": 38.74, "lang": "en"}, token=near)
etel_test_db.run_sql("UPDATE ride_notify_me SET expires_at = DATE_SUB(NOW(), INTERVAL 1 MINUTE) WHERE user_id=%d AND status='open'" % int(nid))
call("driver_go_offline", {}, token=dt)
call("driver_go_online", {"lat": 9.031, "lng": 38.741}, token=dt)
time.sleep(2)
check("an expired request is never sent", st(nid).count("sent") == 1, st(nid))
c, r = call("ride_notify_status", {}, token=near)
check("an expired request reads as not waiting", (r.get("data") or {}).get("waiting") is False, r)

# a rider with a trip cannot ask
_, est = call("ride_estimate_fare", {"distance_km": 2.6, "vehicle_type": "bajaj"}, token=near)
_, b = call("book_ride", {"pickup_lat": 7.05, "pickup_lng": 38.49, "dropoff_lat": 7.07, "dropoff_lng": 38.5, "payment_method": "cash", "quote_token": (est.get("data") or {}).get("quote_token")}, token=near)
if (b.get("data") or {}).get("request_id"):
    c, r = call("ride_notify_me", {"pickup_lat": 9.03, "pickup_lng": 38.74, "lang": "en"}, token=near)
    check("a rider with a trip cannot ask", c == 409, (c, r))
    call("cancel_ride", {"id": b["data"]["request_id"]}, token=near)
else:
    print("  (skipped: could not book a trip here)")
call("driver_go_offline", {}, token=dt)
print("FAILED: %d" % len(FAIL))
sys.exit(1 if FAIL else 0)
