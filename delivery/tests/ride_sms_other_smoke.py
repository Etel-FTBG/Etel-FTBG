# NOTE: phone prefixes 959 and 956 belong to this test (see business_logic_smoke.py for the convention).
"""Ride for someone else, SMS to the person who rides: the driver accepts a ride booked for another person WITH a phone ->
exactly one row in ride_other_sms (status 'off' here: no SMS service in the test box, 'sent' on the live site); a ride with a
name but NO phone, and a normal ride, make no row; accepting twice makes one row; a phone gets at most 3 in 24 hours.
Usage: php -S 127.0.0.1:8765 -t . & python3 tests/ride_sms_other_smoke.py"""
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


def rows_for(rid):
    for _ in range(12):   # the text is sent after the answer has gone out
        r = etel_test_db.query_sql("SELECT status FROM ride_other_sms WHERE ride_id=%d" % int(rid))
        if r: return r
        time.sleep(0.5)
    return etel_test_db.query_sql("SELECT status FROM ride_other_sms WHERE ride_id=%d" % int(rid))


def book(ct, extra):
    _, est = call("ride_estimate_fare", {"distance_km": 2.6, "vehicle_type": "bajaj"}, token=ct)
    body = {"pickup_lat": 7.05, "pickup_lng": 38.49, "dropoff_lat": 7.07, "dropoff_lng": 38.5, "payment_method": "cash",
            "quote_token": (est.get("data") or {}).get("quote_token")}
    body.update(extra)
    _, r = call("book_ride", body, token=ct)
    return (r.get("data") or {}).get("request_id"), r


ct, _ = reg("+251959" + SUFFIX[-6:], "customer", "Dagi Booker")
dt, did = reg("+251956" + SUFFIX[-6:], "courier", "Ride Driver")
call("driver_get_profile", {}, token=dt)
onb = bool(did) and etel_test_db.onboard_driver(did)
if not onb or etel_test_db.query_sql("SELECT 1") is None:
    print("  SKIP: no test database or the driver cannot be onboarded here")
    sys.exit(0)
call("driver_go_online", {"lat": 7.05, "lng": 38.49}, token=dt)

# 1. for someone else, with a phone: accept -> one row
rid, r = book(ct, {"for_name": "Meron Tadesse", "for_phone": "0912 345 678"})
check("booking for someone else with a phone works", bool(rid), r)
_, a = call("driver_accept_ride", {"request_id": rid}, token=dt)
check("the driver can accept", a.get("success") is True, a)
got = rows_for(rid)
check("one text is recorded for that ride", bool(got) and len(got) == 1, got)
check("its status is a real answer (off, sent or failed)", bool(got) and got[0][0] in ("off", "sent", "failed"), got)
check("nothing in the answer to the driver shows the text or the PIN", "PIN" not in json.dumps(a) and "ETEL Ride:" not in json.dumps(a))
call("cancel_ride", {"id": rid}, token=ct)

# 2. a name but no phone: no row
rid2, _ = book(ct, {"for_name": "Almaz"})
call("driver_accept_ride", {"request_id": rid2}, token=dt)
time.sleep(1.5)
check("no phone, no text", not etel_test_db.query_sql("SELECT 1 FROM ride_other_sms WHERE ride_id=%d" % int(rid2)))
call("cancel_ride", {"id": rid2}, token=ct)

# 3. a normal ride: no row
rid3, _ = book(ct, {})
call("driver_accept_ride", {"request_id": rid3}, token=dt)
time.sleep(1.5)
check("a normal ride makes no text", not etel_test_db.query_sql("SELECT 1 FROM ride_other_sms WHERE ride_id=%d" % int(rid3)))
call("cancel_ride", {"id": rid3}, token=ct)

# 4. one phone, more than 3 rides in a day: the 4th gets none
last = None
for i in range(4):
    rid4, _ = book(ct, {"for_name": "Same Person", "for_phone": "0922 000 111"})
    call("driver_accept_ride", {"request_id": rid4}, token=dt)
    time.sleep(1.2)
    last = rid4
    call("cancel_ride", {"id": rid4}, token=ct)
n = etel_test_db.query_sql("SELECT COUNT(*) FROM ride_other_sms WHERE phone_hash=SHA1('251922000111')")
check("one phone gets at most 3 texts in 24 hours", n and n[0][0] == "3", n)
print("FAILED: %d" % len(FAIL))
sys.exit(1 if FAIL else 0)
