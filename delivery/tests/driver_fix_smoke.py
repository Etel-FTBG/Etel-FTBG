"""
ETEL Ride -- admin asks a waiting driver to fix documents (driver_fix_requests), over the real API.

    php -S 127.0.0.1:8765 -t . > /tmp/etel-php.log 2>&1 &
    python3 tests/driver_fix_smoke.py

Rider-made group: organiser starts it, nearby riders join, ONE ride goes to the drivers, equal shares (1/2, 1/3, 1/4).
Driver-posted trip: driver posts a trip on his way, nearby riders join, the first joiner makes his (accepted) ride.
Throwaway database only.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

API_URL = os.environ.get("ETEL_API_URL", "http://127.0.0.1:8765/api/boot.php")
SUFFIX = str(int(time.time()))
PASS, FAIL = [], []
LAT, LNG = 7.0505, 38.49      # Hawassa
DLAT, DLNG = 7.09, 38.52


def rhu(x):
    """round half up, like PHP round() (Python rounds .5 to even; the fare moves with the time of day)"""
    return int(float(x) + 0.5)


def call(action, body=None, token=None):
    payload = dict(body or {}, action=action)
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(API_URL, data=json.dumps(payload).encode(), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as f:
            return f.status, json.loads(f.read().decode())
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode())
        except Exception:
            return e.code, {}


def check(name, cond, detail=""):
    (PASS if cond else FAIL).append(name)
    print(("  OK   " if cond else "  FAIL ") + name + ("" if cond else "  " + str(detail)))


def register(phone, role, name):
    s, r = call("register", {"name": name, "phone": phone, "password": "test1234", "role": role})
    d = r.get("data") or {}
    return d.get("token"), d.get("user_id")


def d(r):
    return (r.get("data") or {})


def grp(r):
    return d(r).get("group") or {}


def sql1(q):
    ok, out, _ = etel_test_db.query_text(q)
    return out.strip().split("\n")[-1] if ok and out.strip() else ""


def main():
    ok, why = etel_test_db.run_sql("SELECT 1")
    if not ok:
        print("SKIP: no test database (%s)" % why); return 0
    tail = SUFFIX[-6:]
    dv, dv_id = register("+251991%s" % tail, "courier", "Fix Driver")
    other, other_id = register("+251992%s" % tail, "courier", "Other Driver")
    s, r = call("login", {"phone": "0900000000", "password": "admin1234"})
    adm = (r.get("data") or {}).get("token")
    if not (dv and other and adm):
        print("SKIP: need two drivers and the seeded admin"); return 0
    call("driver_get_profile", {}, dv)
    s, r = call("driver_get_fix_request", {}, dv)
    check("a driver with no request sees none", r.get("success") is True and d(r).get("request") is None, r)
    s, r = call("admin_driver_ask_changes", {"user_id": dv_id, "items": ["selfie"]}, other)
    check("a driver cannot ask for changes", s in (401, 403) or r.get("success") is False, (s, r))
    s, r = call("admin_driver_ask_changes", {"user_id": dv_id, "items": []}, adm)
    check("asking with nothing ticked is refused", r.get("success") is not True, (s, r))
    s, r = call("admin_driver_ask_changes", {"user_id": dv_id, "items": ["bogus", "<b>x</b>"]}, adm)
    check("unknown items are ignored, so nothing is left to ask", r.get("success") is not True, (s, r))
    s, r = call("admin_driver_ask_changes", {"user_id": 99999999, "items": ["selfie"]}, adm)
    check("an unknown driver is refused", s == 404, (s, r))
    s, r = call("admin_driver_ask_changes", {"user_id": dv_id, "items": ["selfie", "licence_photo", "selfie", "nope"], "note": "Photo is blurry"}, adm)
    check("the admin asks for a selfie and a licence photo", r.get("success") is True and d(r).get("items") == ["selfie", "licence_photo"], r)
    s, r = call("driver_get_fix_request", {}, dv)
    rq = d(r).get("request") or {}
    check("the driver sees the request with note and open status", rq.get("items") == ["selfie", "licence_photo"] and rq.get("note") == "Photo is blurry" and rq.get("status") == "open", r)
    s, r = call("driver_get_fix_request", {}, other)
    check("another driver does not see it", d(r).get("request") is None, r)
    s, r = call("admin_driver_fix_status", {}, adm)
    check("the admin status list has the driver as open", (d(r).get("requests") or {}).get(str(dv_id), {}).get("status") == "open", r)
    s, r = call("admin_driver_fix_status", {}, other)
    check("a driver cannot read the admin list", s in (401, 403) or r.get("success") is False, (s, r))
    etel_test_db.run_sql("UPDATE ride_drivers SET selfie_url='/uploads/test-selfie.jpg' WHERE user_id=%d" % int(dv_id))   # a stored photo is accepted again
    s, r = call("driver_update_profile", {"vehicle_plate": "AA 9911", "vehicle_type": "Car", "selfie_url": "/uploads/test-selfie.jpg"}, dv)
    check("the driver sends new details", r.get("success") is True, (s, r))
    s, r = call("driver_get_fix_request", {}, dv)
    check("the request is now marked resubmitted", (d(r).get("request") or {}).get("status") == "resubmitted", r)
    s, r = call("admin_driver_ask_changes", {"user_id": dv_id, "items": ["plate"]}, adm)
    s, r = call("driver_get_fix_request", {}, dv)
    check("a new request replaces the old one", (d(r).get("request") or {}).get("items") == ["plate"] and sql1("SELECT COUNT(*) FROM driver_fix_requests WHERE driver_user_id=%d AND status<>'closed'" % int(dv_id)) == "1", r)
    s, r = call("admin_driver_ask_changes", {"user_id": dv_id, "items": ["vehicle_photos"]}, adm)
    etel_test_db.run_sql("UPDATE users SET role='customer' WHERE id=%d" % int(dv_id))   # a waiting driver is not promoted to the driver role yet
    u = "http://127.0.0.1/uploads/vehicle_photos/veh_smoke_%d.jpg" % int(dv_id)
    s, r = call("vehicle_photos_save", {"front": u, "side": u, "back": u}, dv)
    check("a driver still waiting for approval can send vehicle pictures", r.get("success") is True and d(r).get("complete") is True, (s, r))
    s, r = call("driver_get_fix_request", {}, dv)
    check("sending vehicle pictures marks the request resubmitted", (d(r).get("request") or {}).get("status") == "resubmitted", r)
    s, r = call("vehicle_photos_save", {"front": "http://evil.example/x.jpg"}, dv)
    check("a picture link that is not ours is refused", r.get("success") is not True, (s, r))
    s, r = call("driver_fix_close", {}, dv)
    s, r = call("driver_get_fix_request", {}, dv)
    check("closing the request removes it", d(r).get("request") is None, r)
    print("\n%d passed, %d failed" % (len(PASS), len(FAIL)))
    for f in FAIL:
        print("  FAILED:", f)
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
