"""
Trip reliability (server): the trip watch, the question to the driver, the position age, the admin's per-trip record, and unchanged fares.

Needs the running API (php -S ... -t .) and a throwaway test database. Skips cleanly without a database.
"""
import datetime
import json
import os
import sys
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

BASE = os.environ.get("ETEL_API_BASE", "http://127.0.0.1:8765/api/")
API_URL = BASE + "boot.php"
TAIL = str(int(time.time()))[-6:]
# Recorded by running this file on the code before this change.
EXPECT_KM, EXPECT_FARE, EXPECT_FINAL = 3.33, 226.72, 226.88
TZ = "SET time_zone = '+03:00'; "
fails = []


def check(name, cond, detail=""):
    print(("  PASS  " if cond else "  FAIL  ") + name + ("" if cond else "  -> " + str(detail)[:300]))
    if not cond:
        fails.append(name)


def http(url, body=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(url, data=None if body is None else json.dumps(body).encode(), headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=30) as f:
            return f.status, f.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


def call(action, body=None, token=None):
    st, text = http(API_URL, dict(body or {}, action=action), token)
    try:
        return st, json.loads(text)
    except ValueError:
        return st, {}


def data(res):
    return res.get("data") or {}


def sql(q):
    return etel_test_db.run_sql(TZ + q)


def one(q):
    ok, out, _ = etel_test_db.query_text(TZ + q)
    return out.strip().split("\n")[-1] if ok and out.strip() else ""


def register(phone, role, name):
    st, res = call("register", {"name": name, "phone": phone, "password": "test1234", "role": role})
    d = data(res)
    return d.get("token"), d.get("user_id")


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("trip reliability")
rider, rider_id = register("+251981%s" % TAIL, "customer", "Reliability Rider")
drv, drv_id = register("+251982%s" % TAIL, "courier", "Reliability Driver")
other, other_id = register("+251983%s" % TAIL, "courier", "Other Driver")
st, res = call("login", {"phone": "0900000000", "password": "admin1234"})
admin = data(res).get("token")
if not (rider and drv and other and admin):
    check("test users signed in", False, (rider, drv, other, admin, res))
    sys.exit(1)
for tok, uid in ((drv, drv_id), (other, other_id)):
    call("driver_get_profile", {}, tok)
    etel_test_db.onboard_driver(uid)

# Peak hours off for this file, so the fare does not depend on the hour of the run. The rule is a list; a window with no days never matches
# (an empty list would bring back the built-in windows).
peaks = one("SELECT HEX(rule_value) FROM pricing_rules WHERE rule_key = 'ride_peak_windows'")
sql("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('ride_peak_windows', '[{\"days\":[],\"start\":\"00:00\",\"end\":\"00:01\"}]', 'test') "
    "ON DUPLICATE KEY UPDATE rule_value = VALUES(rule_value)")
sql("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('ride_offer_wave_secs', 0, 'test') ON DUPLICATE KEY UPDATE rule_value=0")


def ping(lat, sleep_s=0):
    """One GPS report. sleep_s pretends the phone sent nothing for that long before it."""
    if sleep_s:
        past = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=3, seconds=-sleep_s)).strftime("%Y-%m-%d %H:%M:%S")
        sql("UPDATE rides SET last_location_at = '%s' WHERE id = %d" % (past, rid))
        sql("UPDATE rides SET last_fix_at = '%s' WHERE id = %d" % (past, rid))
        sql("UPDATE ride_drivers SET last_seen = DATE_SUB(NOW(), INTERVAL %d SECOND) WHERE user_id = %d" % (sleep_s, drv_id))
    st, res = call("driver_update_location", {"lat": lat, "lng": 38.49, "accuracy": 8, "speed": 8, "ride_id": rid}, drv)
    return data(res).get("meter") or {}


def active():
    st, res = call("driver_get_profile", {}, drv)
    return data(res).get("active_ride") or {}


def stopped_for(minutes):
    """Move the whole trip back in time: the last movement was this long ago."""
    sql("UPDATE ride_path_points SET recorded_at = DATE_SUB(NOW(), INTERVAL %d MINUTE) WHERE ride_id = %d" % (minutes, rid))
    sql("UPDATE rides SET started_at = DATE_SUB(NOW(), INTERVAL %d MINUTE) WHERE id = %d" % (minutes + 1, rid))


def findings():
    st, res = call("admin_ride_watch", {}, admin)
    return [f["rule"] for f in data(res).get("findings") or [] if f.get("ride_id") == rid]


try:
    call("driver_go_online", {"lat": 7.05, "lng": 38.49}, drv)
    st, est = call("ride_estimate_fare", {"distance_km": 2.6, "vehicle_type": "bajaj"}, rider)
    st, res = call("book_ride", {"pickup_lat": 7.05, "pickup_lng": 38.49, "dropoff_lat": 7.09, "dropoff_lng": 38.49, "payment_method": "cash",
                                  "quote_token": data(est).get("quote_token")}, rider)
    rid = data(res).get("request_id")
    check("a ride is booked", bool(rid), res)
    if not rid:
        sys.exit(1)
    call("driver_accept_ride", {"request_id": rid}, drv)
    st, res = call("driver_start_ride", {"ride_id": rid}, drv)
    check("the trip starts", st == 200, res)

    print("1. the fare of the same trip")
    ping(7.0500)
    for i in range(1, 6):
        time.sleep(1.1)
        m = ping(7.0500 + i * 0.0002)           # ~22 m steps
    near = float(m.get("traveled_km") or 0)
    m = ping(7.0800, sleep_s=300)               # ~3.2 km after five silent minutes
    km, fare = float(m.get("traveled_km") or 0), float(m.get("meter_fare") or 0)
    # The same reports must give exactly the same kilometres and money.
    print("     km=%s fare=%s" % (km, fare))
    check("kilometres are unchanged ", abs(km - EXPECT_KM) < 0.005, km)
    check("fare is unchanged", abs(fare - EXPECT_FARE) < 0.005, "fare=%s km=%s" % (fare, km))

    print("2. kilometres joined by a straight line are saved for the admin")
    st, res = call("admin_ride_extra", {"id": rid}, admin)
    gap = data(res).get("gap_km")
    check("admin sees the filled kilometres of this trip", gap is not None and abs(float(gap) - (km - near)) < 0.02, (gap, km, near))
    check("normal reports are not counted as filled", gap is not None and float(gap) < km, (gap, km))

    print("3. the GPS watch")
    stopped_for(20)
    ping(7.0800)                                # parked, the phone still reports
    check("parked car, phone reporting: no GPS silent alarm", "gps" not in findings(), findings())
    sql("UPDATE ride_drivers SET last_seen = DATE_SUB(NOW(), INTERVAL 20 MINUTE) WHERE user_id = %d" % drv_id)
    check("silent phone: GPS silent alarm", "gps" in findings(), findings())

    print("4. is the trip finished?")
    ping(7.0800)
    a = active()
    check("after 10 minutes without movement the driver is asked", a.get("still_ask") is True and int(a.get("still_minutes") or 0) >= 10, {k: a.get(k) for k in ("still_ask", "still_minutes")})
    asked = one("SELECT still_asked_at FROM rides WHERE id = %d" % rid)
    check("one push is recorded", asked not in ("", "NULL"), asked)
    time.sleep(1.1)
    ping(7.0800)
    check("no second push for the same question", one("SELECT still_asked_at FROM rides WHERE id = %d" % rid) == asked)
    st, res = call("driver_trip_still_waiting", {"ride_id": rid}, other)
    check("another driver cannot answer for this trip", st == 404, (st, res))
    st, res = call("driver_trip_still_waiting", {"ride_id": rid}, rider)
    check("the rider cannot answer", st >= 400, (st, res))
    st, res = call("driver_trip_still_waiting", {"ride_id": rid}, drv)
    check("No, I am waiting is accepted", st == 200, (st, res))
    check("then quiet", active().get("still_ask") is False, active().get("still_ask"))
    left = int(one("SELECT TIMESTAMPDIFF(SECOND, NOW(), still_quiet_until) FROM rides WHERE id = %d" % rid) or 0)
    check("quiet for 15 minutes", 840 <= left <= 900, left)
    sql("UPDATE rides SET still_quiet_until = DATE_SUB(NOW(), INTERVAL 1 MINUTE), still_asked_at = DATE_SUB(NOW(), INTERVAL 16 MINUTE) WHERE id = %d" % rid)
    check("asked again after the quiet time", active().get("still_ask") is True)
    ping(7.0800)
    again = one("SELECT TIMESTAMPDIFF(SECOND, still_asked_at, NOW()) FROM rides WHERE id = %d" % rid)
    check("one new push after the quiet time", again != "" and int(again) < 60, again)
    sql("UPDATE rides SET still_asked_at = NULL, still_quiet_until = NULL WHERE id = %d" % rid)
    req = urllib.request.Request(BASE + "cron_ride_monitor.php", headers={"X-Cron-Key": "test_cron_key"})
    with urllib.request.urlopen(req, timeout=60) as f:
        cron = f.read().decode()
    check("the cron also asks, for a phone that is not reporting", one("SELECT still_asked_at FROM rides WHERE id = %d" % rid) not in ("", "NULL"), cron)
    check("the server does not end the trip", one("SELECT status FROM rides WHERE id = %d" % rid) == "in_progress")
    call("driver_toggle_wait", {"ride_id": rid}, drv)
    check("not asked while the waiting clock runs", active().get("still_ask") is False, active().get("still_ask"))
    call("driver_toggle_wait", {"ride_id": rid}, drv)

    print("5. how old the position is")
    sql("UPDATE ride_drivers SET last_seen = DATE_SUB(NOW(), INTERVAL 120 SECOND) WHERE user_id = %d" % drv_id)
    st, res = call("ride_status", {"id": rid}, rider)
    st2, res2 = http(API_URL + "?action=ride_status&id=%d" % rid, None, rider)
    age = data(res).get("driver_position_age") or (json.loads(res2).get("data") or {}).get("driver_position_age")
    check("ride_status says the age in seconds", age is not None and 119 <= int(age) <= 150, age)
    st, text = http(API_URL + "?action=sse_ride_status&once=1&id=%d" % rid, None, rider)
    check("the live stream says it too", '"driver_position_age":1' in text, text)
    st, res = call("ride_get_share_link", {"ride_id": rid}, rider)
    token = data(res).get("share_token")
    st, text = http(BASE + "trip_share.php?t=%s" % token)
    shared = (json.loads(text).get("data") or {})
    age = shared.get("position_age_seconds")
    check("the shared link says the age in seconds (database clock)", age is not None and 119 <= int(age) <= 150, (age, text))
    expected = {"status", "driver_name", "driver_photo", "driver_rating", "vehicle_plate", "vehicle_type", "vehicle_make", "vehicle_color",
                "driver_lat", "driver_lng", "pickup_address", "dropoff_address", "started_at", "position_age_seconds"}
    check("the shared link gives nothing else new (no phone, no price)", set(shared) == expected, sorted(set(shared) ^ expected))
    print("6. the final bill")
    sql("UPDATE rides SET wait_seconds_total = 0 WHERE id = %d" % rid)    # section 4 switched waiting on and off: a second may have passed, that is not this check
    st, res = call("driver_arrived", {"ride_id": rid}, drv)
    final = float(one("SELECT fare_final FROM rides WHERE id = %d" % rid) or 0)
    print("     final=%s" % final)
    check("final fare is unchanged", abs(final - EXPECT_FINAL) < 0.005, (final, res))
finally:
    if peaks:
        sql("UPDATE pricing_rules SET rule_value = UNHEX('%s') WHERE rule_key = 'ride_peak_windows'" % peaks)
    else:
        sql("DELETE FROM pricing_rules WHERE rule_key = 'ride_peak_windows'")
    sql("UPDATE rides SET status = 'cancelled' WHERE passenger_id = %d AND status IN ('searching','accepted','in_progress','arrived')" % int(rider_id))
    sql("UPDATE ride_drivers SET online = 0 WHERE user_id IN (%d, %d)" % (int(drv_id), int(other_id)))
    sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%' OR identifier LIKE 'upload:%'")

if fails:
    print("FAILED: %d" % len(fails))
    sys.exit(1)
print("ALL PASSED")
