"""
driver_location_batch: many GPS points in one call, each with its own time, and the "native Driver" switch (Admin > ETEL app).

  - the same points one by one with the old action, one by one with the new action and in one late batch give the same km and price
  - the old action gives the numbers it gave before this change (EXPECT_KM / EXPECT_FARE)
  - a point is counted once; old, future, pre-trip and post-trip points are not used; made-up times cannot beat the server clock
  - a driver cannot add points to another driver's trip
  - an older point that comes late goes into the hole it belongs to, once, and never beats the same limits
  - the waiting clock stops at the time of the point; gap_km only gets real holes
  - the switch: off by default, owner only, logged; get_hub_apps answers for the signed-in driver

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

API_URL = os.environ.get("ETEL_API_URL", "http://127.0.0.1:8765/api/boot.php")
TAIL = str(int(time.time()))[-6:]
BASE_LAT, BASE_LNG = 7.0500, 38.4900
M = 1.0 / 111000.0   # one metre in degrees of latitude
OLD_KM, OLD_FARE = 1.52, 168.64   # what the code before this change counts for route()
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
        with urllib.request.urlopen(req, timeout=60) as f:
            return f.status, json.loads(f.read().decode())
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode())
        except Exception:
            return e.code, {}


def data(res):
    return res.get("data") or {}


def register(phone, role, name):
    st, res = call("register", {"name": name, "phone": phone, "password": "test1234", "role": role})
    d = data(res)
    return d.get("token"), d.get("user_id")


def sql(q):
    ok_, err = etel_test_db.run_sql(q)
    if not ok_:
        raise RuntimeError(err)


def one(q):
    rows = etel_test_db.query_sql(q)
    if rows is None:
        raise RuntimeError("query failed: " + q)
    return rows[0][0] if rows else ""


def addis(ago=0):
    return (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=3, seconds=-ago)).strftime("%Y-%m-%d %H:%M:%S")


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("GPS points in batches")
rider, rider_id = register("+251977%s" % TAIL, "customer", "Batch Rider")
drv, drv_id = register("+251978%s" % TAIL, "courier", "Batch Driver")
other, other_id = register("+251979%s" % TAIL, "courier", "Batch Other")
st, res = call("login", {"phone": "0900000000", "password": "admin1234"})
admin = data(res).get("token")
if not (rider and drv and other and admin):
    check("test users signed in", False, (rider, drv, other, admin, res))
    sys.exit(1)
for tok, uid in ((drv, drv_id), (other, other_id)):
    call("driver_get_profile", {}, tok)
    etel_test_db.onboard_driver(uid)
# No peak hours, so the fare does not depend on the hour of the run (a window with no days never matches).
sql("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('ride_peak_windows', '[{\"days\":[],\"start\":\"00:00\",\"end\":\"00:01\"}]', 'test') "
    "ON DUPLICATE KEY UPDATE rule_value = VALUES(rule_value)")
sql("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('ride_offer_wave_secs', 0, 'test') ON DUPLICATE KEY UPDATE rule_value=0")


def new_trip(age=600):
    """A trip in progress that started `age` seconds ago at BASE."""
    sql("DELETE FROM login_attempts WHERE identifier LIKE 'book_ride:%'")   # this file books more than 10 trips in 5 minutes
    sql("UPDATE rides SET status='completed' WHERE driver_id=%d AND status IN ('accepted','in_progress','arrived')" % drv_id)
    call("driver_go_online", {"lat": BASE_LAT, "lng": BASE_LNG}, drv)
    sql("UPDATE ride_drivers SET lat=%f, lng=%f, last_seen=NOW() WHERE user_id=%d" % (BASE_LAT, BASE_LNG, drv_id))
    st, est = call("ride_estimate_fare", {"distance_km": 2.6, "vehicle_type": "bajaj"}, rider)
    st, res = call("book_ride", {"pickup_lat": BASE_LAT, "pickup_lng": BASE_LNG, "dropoff_lat": 7.09, "dropoff_lng": BASE_LNG,
                                  "payment_method": "cash", "quote_token": data(est).get("quote_token")}, rider)
    booked, rid = res, data(res).get("request_id")
    call("driver_accept_ride", {"request_id": rid}, drv)
    st, res = call("driver_start_ride", {"ride_id": rid}, drv)
    if not rid or st != 200:
        check("a trip starts", False, (booked, res))
        sys.exit(1)
    # The API's database session runs on Addis time; this client runs on UTC, so times are written as text.
    sql("UPDATE rides SET started_at = '%s', last_location_at = '%s' WHERE id = %d" % (addis(age), addis(age), rid))
    return rid


def route():
    """(metres north, speed) every 5 seconds: driving, a parked spell, one impossible glitch, more driving."""
    r = [(40 * i, 8.0) for i in range(1, 21)]
    r += [(800 + (6 if i % 2 else -6), 0.0) for i in range(6)]
    r += [(5000, 8.0)]
    r += [(800 + 40 * i, 8.0) for i in range(1, 20)]
    return r


def points(age=None, step=5, start_id=1):
    """The route as batch points; the first one was taken `age` seconds ago."""
    r = route()
    age = age if age is not None else step * len(r)
    now = time.time()
    return [{"id": start_id + i, "ts": int((now - age + step * (i + 1)) * 1000) - 1000, "lat": BASE_LAT + m * M, "lng": BASE_LNG,
             "accuracy": 8, "speed": s, "mocked": False} for i, (m, s) in enumerate(r)]


def batch(rid, pts, tok=None, sent_at=None):
    body = {"ride_id": rid, "points": pts, "sent_at": sent_at if sent_at is not None else int(time.time() * 1000)}
    return call("driver_location_batch", body, tok or drv)


def ride_km(rid):
    return float(one("SELECT traveled_km FROM rides WHERE id=%d" % rid) or 0)


def bill(rid):
    st, res = call("driver_arrived", {"ride_id": rid}, drv)
    d = data(res)
    return float(d.get("distance_km") or 0), float(d.get("fare") or 0)


try:
    print("1. the old action, one point at a time")
    rid = new_trip()
    for m, s in route():
        sql("UPDATE rides SET last_location_at = DATE_SUB(last_location_at, INTERVAL 5 SECOND) WHERE id=%d" % rid)
        st, res = call("driver_update_location", {"lat": BASE_LAT + m * M, "lng": BASE_LNG, "accuracy": 8, "speed": s, "ride_id": rid}, drv)
    live_km, live_fare = bill(rid)
    print("     km=%s fare=%s" % (live_km, live_fare))
    check("the old action gives the same kilometres as before", abs(live_km - OLD_KM) < 0.005 and abs(live_fare - OLD_FARE) < 0.005, (live_km, live_fare))
    if os.environ.get("OLD_ONLY"):
        sys.exit(1 if fails else 0)

    print("2. the same points, one per call, with the new action")
    rid = new_trip()
    for p in points():
        st, res = batch(rid, [p])
    check("the new action answers", st == 200 and data(res).get("updated") is True, res)
    km, fare = bill(rid)
    check("same kilometres and price", (km, fare) == (live_km, live_fare), (km, fare))

    print("3. the same points in one late batch")
    rid = new_trip()
    pts = points()
    st, res = batch(rid, list(reversed(pts)))          # the server sorts by time
    meter = data(res).get("meter") or {}
    check("the batch answers with the meter", st == 200 and abs(float(meter.get("traveled_km") or 0) - live_km) < 0.005, res)
    st, res = batch(rid, pts)
    check("the same batch sent again adds nothing", ride_km(rid) == float(meter.get("traveled_km") or -1) and data(res).get("used") == 0, (ride_km(rid), res))
    gap = float(one("SELECT gap_km FROM rides WHERE id=%d" % rid) or 0)
    check("normal saved points are not counted as filled by a straight line", gap < 0.05, gap)
    km, fare = bill(rid)
    check("same kilometres and price", (km, fare) == (live_km, live_fare), (km, fare))
    st, res = batch(rid, [dict(pts[-1], id=999, ts=int(time.time() * 1000), lat=BASE_LAT + 3000 * M)])
    check("a point after the trip end is not used", data(res).get("used") == 0 and data(res).get("meter") is None and ride_km(rid) == live_km,
          (res, ride_km(rid)))

    print("4. what is not used")
    rid = new_trip(age=120)
    now = int(time.time() * 1000)
    good = {"id": 1, "ts": now - 60000, "lat": BASE_LAT + 300 * M, "lng": BASE_LNG, "accuracy": 8, "speed": 8, "mocked": False}
    batch(rid, [good])
    km0 = ride_km(rid)
    check("a good point is counted", 0.29 <= km0 <= 0.31, km0)
    batch(rid, [dict(good, id=2, ts=now - 80000, lat=BASE_LAT + 700 * M)])
    check("a point older than the last used one is not used", ride_km(rid) == km0, ride_km(rid))
    batch(rid, [dict(good, id=3, ts=now + 600000, lat=BASE_LAT + 700 * M)])
    check("a point from the future is not used", ride_km(rid) == km0, ride_km(rid))
    rid = new_trip(age=30)
    batch(rid, [dict(good, ts=int(time.time() * 1000) - 90000)])
    check("a point from before the trip start is not used", ride_km(rid) == 0, ride_km(rid))
    st, res = batch(rid, [good] * 201)
    check("more than 200 points are refused", st == 422, (st, res))

    print("5. made-up times")
    rid = new_trip(age=60)
    now = int(time.time() * 1000)
    fake = [{"id": i, "ts": now - 59000 + i * 290, "lat": BASE_LAT + 80 * i * M, "lng": BASE_LNG, "accuracy": 5, "speed": 30} for i in range(1, 201)]
    batch(rid, fake)
    check("200 points squeezed into a minute cannot beat 120 km/h of server time", ride_km(rid) <= 2.1, ride_km(rid))
    rid = new_trip(age=60)
    now = int(time.time() * 1000)
    fake = [{"id": i, "ts": now - 3600000 + i * 60000, "lat": BASE_LAT + 1500 * i * M, "lng": BASE_LNG, "accuracy": 5, "speed": 30} for i in range(1, 60)]
    batch(rid, fake)
    check("an hour of made-up points on a one minute trip counts no more than that minute", ride_km(rid) <= 2.1, ride_km(rid))

    print("6. a phone whose clock is wrong")
    rid = new_trip()
    skew = 3600 * 1000
    batch(rid, [dict(p, ts=p["ts"] + skew) for p in points()], sent_at=int(time.time() * 1000) + skew)
    check("a phone one hour ahead still gets the same kilometres", abs(ride_km(rid) - live_km) < 0.005, ride_km(rid))

    print("7. another driver's trip")
    rid = new_trip()
    st, res = batch(rid, points(), tok=other)
    check("no meter and no kilometres for a driver who is not on the trip", data(res).get("meter") is None and ride_km(rid) == 0, (res, ride_km(rid)))

    print("8. holes and the waiting clock")
    rid = new_trip()
    now = int(time.time() * 1000)
    a = {"id": 1, "ts": now - 200000, "lat": BASE_LAT + 40 * M, "lng": BASE_LNG, "accuracy": 8, "speed": 8}
    batch(rid, [a, dict(a, id=2, ts=now - 100000, lat=BASE_LAT + 840 * M)])
    gap = float(one("SELECT gap_km FROM rides WHERE id=%d" % rid) or 0)
    check("holes inside a batch (400 s before the first point, 100 s before the second) are noted as a straight line", 0.83 <= gap <= 0.85, gap)
    rid = new_trip()
    call("driver_toggle_wait", {"ride_id": rid}, drv)
    sql("UPDATE rides SET wait_started_at='%s' WHERE id=%d" % (addis(100), rid))
    batch(rid, [dict(a, ts=int(time.time() * 1000) - 60000, lat=BASE_LAT + 300 * M)])
    w = one("SELECT CONCAT(wait_active, ',', wait_seconds_total) FROM rides WHERE id=%d" % rid).split(",")
    check("the waiting clock stops at the time the car moved, not when the batch arrived", w[0] == "0" and 37 <= int(w[1]) <= 43, w)

    print("8b. older points that arrive after a newer one (the screen was off)")
    E = M / 0.99255   # one metre in degrees of longitude here

    def road(step5):
        """Every 5 s, 40 m: north for 6 steps, then east. step5 = which 5 s."""
        n, e = (40 * step5, 0) if step5 <= 6 else (240, 40 * (step5 - 6))
        return {"id": step5, "ts": now - 100000 + step5 * 5000, "lat": BASE_LAT + n * M, "lng": BASE_LNG + e * E, "accuracy": 6, "speed": 8.0}
    rid = new_trip()
    now = int(time.time() * 1000)
    early, hole, after = [road(i) for i in range(1, 4)], [road(i) for i in range(4, 10)], [road(i) for i in range(10, 14)]
    batch(rid, early + hole + after)
    right = ride_km(rid)
    rid = new_trip()
    batch(rid, early + after)
    short = ride_km(rid)
    check("without them the hole is a straight line, shorter than the road", short < right - 0.05, (short, right))
    holes = one("SELECT CONCAT(holes, ',', hole_km) FROM ride_gps_trips WHERE ride_id=%d" % rid)
    check("the 35 second hole is noted, and gap_km (60 s) stays empty", holes.split(",")[0] == "2" and float(one("SELECT gap_km FROM rides WHERE id=%d" % rid)) < 0.05, holes)
    st, res = batch(rid, list(reversed(hole)))
    check("they go into the hole: the same kilometres as in the right order", abs(ride_km(rid) - right) < 0.01 and data(res).get("put_back") >= 5, (ride_km(rid), right, res))
    check("the answer has the new kilometres", abs(float((data(res).get("meter") or {}).get("traveled_km") or 0) - right) < 0.011, res)
    km = ride_km(rid)
    st, res = batch(rid, early + hole + after)
    check("all points sent again: nothing more", ride_km(rid) == km and data(res).get("put_back") == 0 and data(res).get("used") == 0, (km, ride_km(rid), res))
    st, res = call("get_ride_path", {"ride_id": rid}, drv)
    ns = [round((p["lat"] - BASE_LAT) / M + (p["lng"] - BASE_LNG) / E) for p in data(res).get("points") or []]
    check("the drawn road is in the order of time", ns == sorted(ns) and len(ns) >= 12, ns)
    bill(rid)
    done = ride_km(rid)
    batch(rid, [dict(hole[2], ts=hole[2]["ts"] + 1000, lat=BASE_LAT + 500 * M)])
    check("nothing after the trip end", ride_km(rid) == done, (done, ride_km(rid)))
    rid = new_trip()
    batch(rid, early + after)
    km = ride_km(rid)
    batch(rid, [dict(hole[2], lat=BASE_LAT + 3000 * M)])
    check("a late point that is too far for the time adds nothing", ride_km(rid) == km, (km, ride_km(rid)))
    batch(rid, [dict(hole[2], lat=BASE_LAT + 400 * M, accuracy=90)])
    check("a poor late point adds nothing", ride_km(rid) == km, (km, ride_km(rid)))
    batch(rid, [dict(hole[2], lat=BASE_LAT + 165 * M, speed=0.0)])
    check("drift of a standing car adds nothing", ride_km(rid) == km, (km, ride_km(rid)))
    batch(rid, [dict(hole[2], lat=BASE_LAT + 400 * M, mocked=True)])
    check("a mocked late point adds nothing", ride_km(rid) == km, (km, ride_km(rid)))
    batch(rid, hole, tok=other)
    check("another driver cannot fill it", ride_km(rid) == km, (km, ride_km(rid)))
    rid = new_trip(age=60)
    now = int(time.time() * 1000)
    a = {"id": 1, "ts": now - 55000, "lat": BASE_LAT + 40 * M, "lng": BASE_LNG, "accuracy": 5, "speed": 30}
    batch(rid, [a, dict(a, ts=now - 1000, lat=BASE_LAT + 80 * M)])
    batch(rid, [dict(a, ts=now - 55000 + i * 3000, lat=BASE_LAT + (400 if i % 2 else 40) * M) for i in range(1, 17)])
    batch(rid, [dict(a, ts=now - 55000 + i * 3000 + 1500, lat=BASE_LAT + (900 if i % 2 else 40) * M) for i in range(1, 17)])
    check("made-up late points cannot beat 120 km/h of server time", ride_km(rid) <= 2.1, ride_km(rid))

    print("9. fake GPS")
    rid = new_trip()
    sql("INSERT INTO app_hub_settings (setting_key, setting_value, updated_by, updated_at) VALUES ('trust_block_fake_gps','1',0,NOW()) ON DUPLICATE KEY UPDATE setting_value='1'")
    try:
        now = int(time.time() * 1000)
        a = {"id": 1, "ts": now - 100000, "lat": BASE_LAT + 300 * M, "lng": BASE_LNG, "accuracy": 8, "speed": 8}
        st, res = batch(rid, [a, dict(a, id=2, ts=now - 50000, lat=BASE_LAT + 600 * M, mocked=True)])
        check("a mocked point is refused like before", st == 403 and data(res).get("code", res.get("code")) == "fake_gps", (st, res))
        check("the real point before it was counted, the mocked one was not", 0.29 <= ride_km(rid) <= 0.31, ride_km(rid))
        check("and the driver is offline", one("SELECT online FROM ride_drivers WHERE user_id=%d" % drv_id) == "0")
    finally:
        sql("DELETE FROM app_hub_settings WHERE setting_key='trust_block_fake_gps'")

    print("9b. the sender changes in the middle of a trip: app -> page -> app, no kilometre twice")
    rid = new_trip(300)

    def one_point(metres, ago):
        return {"id": metres, "ts": int((time.time() - ago) * 1000), "lat": BASE_LAT + metres * M, "lng": BASE_LNG, "accuracy": 8, "speed": 8.0}
    st, res = batch(rid, [one_point(40 * i, 200 - 5 * i) for i in range(1, 11)])      # the app: 40 to 400 m
    check("the app counted 0.40 km", abs(ride_km(rid) - 0.4) < 0.015, ride_km(rid))
    st, res = call("driver_update_location", {"lat": BASE_LAT + 1000 * M, "lng": BASE_LNG, "accuracy": 8, "speed": 8.0, "ride_id": rid}, drv)   # the page: at 1000 m
    km = ride_km(rid)
    check("the page goes on from there: 1.00 km", abs(km - 1.0) < 0.015, (km, res))
    st, res = batch(rid, [one_point(40 * i, 200 - 5 * i) for i in range(1, 26)])      # late points of the same road, also the first ones again
    check("the app's late points of the same road add nothing", st == 200 and data(res).get("used") == 0 and ride_km(rid) == km, (km, ride_km(rid), res))
    time.sleep(3)
    st, res = batch(rid, [one_point(1040, 0)])
    check("the app goes on: 1.04 km", abs(ride_km(rid) - 1.04) < 0.015, ride_km(rid))

    print("10. the switches: native Driver, and App GPS for the web Driver")
    sql("DELETE FROM app_hub_settings WHERE setting_key LIKE 'native\\_driver\\_%' OR setting_key='app_gps_mode'")

    def answer(tok, name="native_driver"):
        st, res = call("get_hub_apps", {}, tok)
        return data(res).get(name)

    check("App GPS is off at the start", answer(drv, "app_gps") == {"on": False, "min_version_code": 0}, answer(drv, "app_gps"))

    check("off at the start", answer(drv) == {"on": False, "min_version_code": 0}, answer(drv))
    st, res = call("admin_native_driver_save", {"mode": "all"}, drv)
    check("a driver cannot switch it", st in (401, 403), (st, res))
    st, res = call("admin_native_driver_save", {"mode": "sometimes"}, admin)
    check("an unknown mode is refused", st == 422, (st, res))
    st, res = call("admin_native_driver_save", {"mode": "chosen", "min_version_code": 42}, admin)
    check("the owner chooses 'chosen drivers'", st == 200, (st, res))
    check("nobody is chosen yet", answer(drv) == {"on": False, "min_version_code": 42}, answer(drv))
    st, res = call("admin_native_driver_save", {"add_phone": "0978%s" % TAIL}, admin)
    check("the owner adds a driver by phone", st == 200, (st, res))
    st, res = call("admin_native_driver_save", {"add_phone": "0977%s" % TAIL}, admin)
    check("a phone that is not a driver is refused", st == 422, (st, res))
    check("yes for the chosen driver", (answer(drv) or {}).get("on") is True, answer(drv))
    check("no for another driver", (answer(other) or {}).get("on") is False, answer(other))
    st, res = call("admin_native_driver_get", {}, admin)
    check("the owner sees the chosen drivers", [d.get("user_id") for d in data(res).get("drivers") or []] == [drv_id] and data(res).get("mode") == "chosen", res)
    check("App GPS did not move with it", (answer(drv, "app_gps") or {}).get("on") is False, answer(drv, "app_gps"))
    st, res = call("admin_native_driver_save", {"app_gps_mode": "all"}, drv)
    check("a driver cannot switch App GPS", st in (401, 403), (st, res))
    st, res = call("admin_native_driver_save", {"app_gps_mode": "x"}, admin)
    check("an unknown App GPS choice is refused", st == 422, (st, res))
    st, res = call("admin_native_driver_save", {"app_gps_mode": "chosen", "mode": "off"}, admin)
    check("App GPS works alone, for the chosen driver only", answer(drv, "app_gps") == {"on": True, "min_version_code": 42} and (answer(other, "app_gps") or {}).get("on") is False
          and (answer(drv) or {}).get("on") is False, (answer(drv, "app_gps"), answer(other, "app_gps"), answer(drv)))
    call("admin_native_driver_save", {"app_gps_mode": "all"}, admin)
    check("App GPS for all drivers, not for customers", (answer(other, "app_gps") or {}).get("on") is True and (answer(rider, "app_gps") or {}).get("on") is False)
    call("admin_native_driver_save", {"app_gps_mode": "off"}, admin)
    call("admin_native_driver_save", {"mode": "all"}, admin)
    check("all drivers", (answer(other) or {}).get("on") is True, answer(other))
    check("but not a customer", (answer(rider) or {}).get("on") is False, answer(rider))
    call("admin_native_driver_save", {"remove_id": drv_id}, admin)
    call("admin_native_driver_save", {"mode": "off"}, admin)
    check("off again", (answer(drv) or {}).get("on") is False, answer(drv))
    check("changes are logged", int(one("SELECT COUNT(*) FROM staff_audit_log WHERE action='native_driver_switch'") or 0) >= 4)
finally:
    sql("DELETE FROM app_hub_settings WHERE setting_key LIKE 'native\\_driver\\_%' OR setting_key='app_gps_mode'")
    sql("DELETE FROM pricing_rules WHERE rule_key='ride_peak_windows'")
    sql("UPDATE rides SET status='completed' WHERE driver_id=%d AND status IN ('accepted','in_progress','arrived')" % drv_id)
    sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%' OR identifier LIKE 'upload:%'")

print("\n%s" % ("ALL PASS" if not fails else "FAILED: " + ", ".join(fails)))
sys.exit(1 if fails else 0)
