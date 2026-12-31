"""
Test week report (Admin > ETEL app > Native Driver): what is counted for each driver and week.

  - saved points: every used point of driver_location_batch, and the ones that came 60 seconds or more late; the same points again add nothing
  - ride alerts: written only when a phone or browser took the alert, once for each trip and driver; a tap counts once, only for alerts to the ETEL app
  - no answer: the request ended without a driver and this driver did not accept, decline or offer a price
  - trips, km and straight-line km by week; a week from before the counting says null, not 0
  - owner only, and no phone number in the answer

Needs the running API (php -S ... -t .) and a throwaway test database. Skips cleanly without a database.
"""
import datetime
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
API_DIR = os.path.join(HERE, "..", "api")
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

API_URL = os.environ.get("ETEL_API_URL", "http://127.0.0.1:8765/api/boot.php")
TAIL = str(int(time.time()))[-6:]
LAT, LNG = 7.0500, 38.4900
M = 1.0 / 111000.0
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
    d = data(call("register", {"name": name, "phone": phone, "password": "test1234", "role": role})[1])
    return d.get("token"), d.get("user_id")


def sql(q):
    ok_, err = etel_test_db.run_sql(q)
    if not ok_:
        raise RuntimeError(err)


def one(q):
    rows = etel_test_db.query_sql(q)
    return rows[0][0] if rows else ""


def addis(ago=0):
    return (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=3, seconds=-ago)).strftime("%Y-%m-%d %H:%M:%S")


def push(uid, ride, kind="new_ride_request"):
    """The real etel_push_to_user(). Only the call to the push service is a stand-in: an address with 'good' in it answers OK."""
    c = etel_test_db._cfg()
    php = """<?php
define('APP_VER', 'test');
$src = file_get_contents(%(f)s);
$src = str_replace(array('__DIR__', 'function etel_send_expo_push('), array(%(d)s, 'function etel_send_expo_push_real('), $src);
function etel_send_expo_push($to, $p) { return strpos($to, 'good') !== false ? array('ok'=>true,'http_code'=>200,'error'=>null) : array('ok'=>false,'http_code'=>500,'error'=>'test'); }
eval('?>' . $src);
$pdo = new PDO(%(dsn)s, %(u)s, getenv('MYSQL_PWD'), array(PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION));
$pdo->exec("SET time_zone = '+03:00'");
etel_push_to_user($pdo, %(uid)d, array('title' => 't', 'body' => 'b', 'data' => array('type' => %(k)s, 'ride_id' => %(ride)d)));
echo 'done';
""" % {"f": json.dumps(os.path.join(API_DIR, "webpush.php")), "d": json.dumps("'" + API_DIR + "'"), "dsn": json.dumps("mysql:host=%s;dbname=%s;charset=utf8mb4" % (c["host"], c["name"])),
       "u": json.dumps(c["user"]), "uid": uid, "k": json.dumps(kind), "ride": ride}
    with tempfile.NamedTemporaryFile("w", suffix=".php", delete=False) as f:
        f.write(php)
    r = subprocess.run(["php", f.name], capture_output=True, text=True, env=dict(os.environ, MYSQL_PWD=c["pass"]), timeout=60)
    os.unlink(f.name)
    if "done" not in r.stdout:
        raise RuntimeError(r.stdout + r.stderr)


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("Test week report")
rider, rider_id = register("+251967%s" % TAIL, "customer", "Week Rider")
drv, drv_id = register("+251968%s" % TAIL, "courier", "Week Driver")
other, other_id = register("+251969%s" % TAIL, "courier", "Week Other")
admin = data(call("login", {"phone": "0900000000", "password": "admin1234"})[1]).get("token")
if not (rider and drv and other and admin):
    check("test users signed in", False, (rider, drv, other, admin))
    sys.exit(1)
for tok, uid in ((drv, drv_id), (other, other_id)):
    call("driver_get_profile", {}, tok)
    etel_test_db.onboard_driver(uid)


def ride(status, driver=None, started=600, completed=None, km=0, gap=0, fix=True):
    sql("INSERT INTO rides (passenger_id, driver_id, status, pickup_lat, pickup_lng, created_at, started_at, completed_at, traveled_km, gap_km, last_fix_at, vehicle_type) VALUES "
        "(%d, %s, '%s', %f, %f, '%s', '%s', %s, %f, %f, %s, 'bajaj')" % (rider_id, driver or "NULL", status, LAT, LNG, addis(started), addis(started),
                                                                    "'%s'" % completed if completed else "NULL", km, gap, "'%s'" % addis(started) if fix else "NULL"))
    return int(one("SELECT MAX(id) FROM rides WHERE passenger_id=%d" % rider_id))


def report():
    st, res = call("admin_driver_week_report", {}, admin)
    return st, data(res)


def row(week, uid=None):
    for w in report()[1].get("weeks") or []:
        if w["week"] == week:
            for d in w["drivers"]:
                if d["user_id"] == (uid or drv_id):
                    return d
    return None


now_addis = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=3)
monday = (now_addis - datetime.timedelta(days=now_addis.weekday())).date()
WEEK, OLD = monday.isoformat(), (monday - datetime.timedelta(days=21)).isoformat()
try:
    call("driver_toggle_wait", {"ride_id": 0}, drv)      # makes sure the ride tables are complete
    call("driver_location_batch", {"points": []}, drv)
    rid = ride("in_progress", drv_id)
    call("driver_update_location", {"lat": LAT, "lng": LNG, "accuracy": 8, "ride_id": rid}, drv)      # creates gap_km, point_at
    sql("UPDATE rides SET point_at=NULL, last_lat=NULL, last_lng=NULL, last_location_at=NULL, last_fix_at=NULL WHERE id=%d" % rid)

    print("1. saved points")
    now = int(time.time() * 1000)
    pts = [{"id": i, "ts": now - ago * 1000, "lat": LAT + 40 * i * M, "lng": LNG, "accuracy": 8, "speed": 8.0} for i, ago in enumerate((300, 200, 100, 30, 10))]
    st, res = call("driver_location_batch", {"ride_id": rid, "sent_at": now, "points": pts}, drv)
    r = row(WEEK) or {}
    check("5 points from the app, 3 of them came late", st == 200 and (r.get("points"), r.get("late_points")) == (5, 3), (st, res, r))
    call("driver_location_batch", {"ride_id": rid, "sent_at": now, "points": pts}, drv)
    r = row(WEEK) or {}
    check("the same points sent again add nothing", (r.get("points"), r.get("late_points")) == (5, 3), r)

    print("1b. the totals of the phone")
    one_trip = "SELECT CONCAT_WS(',', IFNULL(phone_got,'-'), IFNULL(phone_kept,'-'), IFNULL(phone_older,'-'), used, put_back, holes) FROM ride_gps_trips WHERE ride_id=%d" % rid
    check("an older app sends no totals: empty, not 0", one(one_trip).startswith("-,-,-,5,0,"), one(one_trip))
    for got in (50, 60, 55, "x"):
        call("driver_location_batch", {"ride_id": rid, "sent_at": now, "points": pts, "phone": {"got": got, "kept": 40, "older": 3}}, drv)
    check("the totals only go up, also when they come again or are nonsense", one(one_trip).startswith("60,40,3,5,0,"), one(one_trip))
    call("driver_location_batch", {"ride_id": rid, "sent_at": now, "points": pts, "phone": {"got": 9999}}, other)
    check("another driver cannot change them", one(one_trip).startswith("60,40,3,5,0,"), one(one_trip))

    print("2. trips and kilometres by week")
    sql("UPDATE rides SET status='completed', completed_at='%s', traveled_km=10.5, gap_km=0.8 WHERE id=%d" % (addis(), rid))
    ride("completed", drv_id, completed=addis(), km=4.5)
    ride("completed", drv_id, completed=OLD + " 00:00:01", km=7, fix=False)
    ride("completed", other_id, completed=addis(), km=2, gap=0.1)
    r = row(WEEK) or {}
    check("this week: 2 trips, 15 km, 0.8 km by a straight line", (r.get("trips"), r.get("km"), r.get("gap_km")) == (2, 15, 0.8), r)
    holes = [int(x) for x in one("SELECT holes FROM ride_gps_trips WHERE ride_id=%d" % rid).split()]
    check("holes and the phone's totals are in the report", [r.get("holes")] == holes and holes[0] >= 3 and (r.get("phone_got"), r.get("phone_older"), r.get("phone_used"), r.get("put_back")) == (60, 3, 5, 0), (holes, r))
    r = row(OLD) or {}
    check("three weeks ago: 1 trip; numbers that were not counted then are empty, not 0",
          (r.get("trips"), r.get("km")) == (1, 7) and all(k in r and r[k] is None for k in ("gap_km", "points", "late_points", "alerts", "opened", "no_answer", "holes", "hole_km", "put_back", "phone_got")), r)
    r = row(WEEK, other_id) or {}
    check("another driver has an own row", (r.get("trips"), r.get("km"), r.get("points")) == (1, 2, 0), r)

    print("3. ride alerts")
    sql("DELETE FROM push_subscriptions WHERE user_id IN (%d, %d)" % (drv_id, other_id))
    sql("INSERT INTO push_subscriptions (user_id, type, endpoint, endpoint_hash, p256dh, auth) VALUES (%d, 'expo', 'ExponentPushToken[good%s]', 'good%s', '', ''), (%d, 'expo', 'ExponentPushToken[bad%s]', 'bad%s', '', '')"
        % (drv_id, TAIL, TAIL, other_id, TAIL, TAIL))
    missed, declined, offered, taken, open_ = ride("cancelled"), ride("cancelled"), ride("cancelled"), ride("completed", other_id, completed=addis(), km=1), ride("searching")
    for x in (missed, declined, offered, taken, open_):
        push(drv_id, x)
        push(other_id, x)
    push(drv_id, missed)
    push(drv_id, missed, "chat")
    sql("INSERT IGNORE INTO ride_driver_exclusions (ride_id, driver_id) VALUES (%d, %d)" % (declined, drv_id))
    sql("INSERT INTO ride_counter_offers (ride_id, driver_id, price) VALUES (%d, %d, 100)" % (offered, drv_id))
    r = row(WEEK) or {}
    check("5 requests rang on the phone, the second alert for the same trip is not one more", r.get("alerts") == 5, r)
    check("no answer: only the request that ended with nothing from this driver", r.get("no_answer") == 1, r)
    check("an alert that no phone took is not counted", (row(WEEK, other_id) or {}).get("alerts") == 0, row(WEEK, other_id))
    st, _ = call("driver_alert_opened", {"ride_id": missed}, drv)
    call("driver_alert_opened", {"ride_id": missed}, drv)
    call("driver_alert_opened", {"ride_id": declined}, other)
    call("driver_alert_opened", {"ride_id": 0}, drv)
    r = row(WEEK) or {}
    check("a tap counts once, and only for the driver who got the alert", st == 200 and r.get("opened") == 1, (st, r))

    print("4. who may see it")
    st, _ = call("admin_driver_week_report", {}, drv)
    check("a driver may not", st in (401, 403), st)
    st, d = report()
    raw = json.dumps(d)
    check("no phone number in the answer", st == 200 and "967" + TAIL not in raw and "968" + TAIL not in raw and '"phone"' not in raw, raw[:300])
    check("8 weeks, newest first, each from Monday", len(d["weeks"]) == 8 and d["weeks"][0]["week"] == WEEK and d["weeks"][3]["week"] == OLD, [w["week"] for w in d["weeks"]])
    call("admin_native_driver_save", {"add_phone": "0968%s" % TAIL}, admin)
    check("a chosen driver is marked as test driver, the other is not", (row(WEEK) or {}).get("test") is True and (row(WEEK, other_id) or {}).get("test") is False)
finally:
    call("admin_native_driver_save", {"remove_id": drv_id}, admin)
    sql("DELETE FROM rides WHERE passenger_id=%d" % rider_id)
    sql("DELETE FROM push_subscriptions WHERE user_id IN (%d, %d)" % (drv_id, other_id))
    sql("DELETE FROM app_hub_settings WHERE setting_key LIKE 'native\\_driver\\_%'")
    sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%'")

print("\n%s" % ("ALL PASS" if not fails else "FAILED: " + ", ".join(fails)))
sys.exit(1 if fails else 0)
