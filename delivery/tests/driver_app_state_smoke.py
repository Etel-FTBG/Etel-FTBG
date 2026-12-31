"""
Admin > ETEL app > Native Driver > "Drivers and their phones" (N5): what the app tells about a driver's phone, and what the owner sees.

  - driver_app_state: kept per driver, only for driver accounts; nonsense is cleaned; a note without a screen keeps the last screen
  - alerts "yes" only when the phone says so AND the server has the phone's alert address
  - the owner's list: chosen drivers (also without a note yet) and drivers who sent a note in the last 14 days; no phone numbers, no positions

Needs the running API (php -S ... -t .) and a throwaway test database. Skips cleanly without a database.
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
TAIL = str(int(time.time()))[-6:]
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


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("Drivers and their phones")
rider, rider_id = register("+251954%s" % TAIL, "customer", "State Rider")
drv, drv_id = register("+251955%s" % TAIL, "courier", "State Driver")
new, new_id = register("+251956%s" % TAIL, "courier", "State Newcomer")
admin = data(call("login", {"phone": "0900000000", "password": "admin1234"})[1]).get("token")
if not (rider and drv and new and admin):
    check("test users signed in", False, (rider, drv, new, admin))
    sys.exit(1)
for tok, uid in ((drv, drv_id), (new, new_id)):
    call("driver_get_profile", {}, tok)
    etel_test_db.onboard_driver(uid)


def view():
    st, res = call("admin_native_driver_get", {}, admin)
    return st, data(res)


def row(uid):
    for r in view()[1].get("phones") or []:
        if r["user_id"] == uid:
            return r
    return None


try:
    call("admin_native_driver_save", {"add_phone": "0956%s" % TAIL}, admin)
    r = row(new_id)
    check("a chosen driver is listed before the app sent anything", r is not None and r["seen_at"] is None and r["apk"] is None and r["waiting"] is None and r["alerts"] is None, r)
    check("a driver who is not chosen and sent nothing is not listed", row(drv_id) is None)

    st, res = call("driver_app_state", {"screen": "native", "apk": 22, "code_date": "2026-12-31", "alerts": True, "waiting": 3, "pos_age_s": 120}, drv)
    r = row(drv_id) or {}
    check("the note is saved", st == 200 and data(res).get("saved") is True and (r.get("screen"), r.get("apk"), r.get("code_date"), r.get("waiting")) == ("native", 22, "2026-12-31", 3), (st, res, r))
    check("last position is the server's time minus the age", r.get("pos_ago_s") is not None and 118 <= r["pos_ago_s"] <= 180, r)
    check("alerts: the phone says yes but the server has no address for it", r.get("alerts") is False, r)
    sql("INSERT INTO push_subscriptions (user_id, type, endpoint, endpoint_hash, p256dh, auth) VALUES (%d, 'expo', 'ExponentPushToken[state%s]', 'state%s', '', '')" % (drv_id, TAIL, TAIL))
    check("alerts: yes with both", (row(drv_id) or {}).get("alerts") is True)

    call("driver_app_state", {"apk": 22, "alerts": False, "waiting": 0}, drv)
    r = row(drv_id) or {}
    check("a note from the GPS task keeps the screen and the last position", r.get("screen") == "native" and r.get("pos_ago_s") is not None and r.get("waiting") == 0 and r.get("alerts") is False, r)
    st, _ = call("driver_app_state", {"screen": "<b>x</b>", "apk": "nonsense", "code_date": "yesterday", "waiting": -5, "pos_age_s": "x"}, drv)
    r = row(drv_id) or {}
    check("nonsense changes nothing that was known", st == 200 and r.get("screen") == "native" and r.get("apk") == 22 and r.get("code_date") == "2026-12-31" and r.get("waiting") == 0, (st, r))

    st, res = call("driver_app_state", {"screen": "web", "apk": 21}, rider)
    check("a customer leaves no note", st == 200 and data(res).get("saved") is False and row(rider_id) is None, (st, res))
    st, _ = call("driver_app_state", {"apk": 22})
    check("not signed in: refused", st == 401, st)

    d = view()[1]
    raw = json.dumps(d.get("phones"))
    check("no phone number and no position in the list", "95" + "5" + TAIL not in raw and '"phone"' not in raw and '"lat"' not in raw, raw[:300])
    st, _ = call("admin_native_driver_get", {}, drv)
    check("a driver may not see the list", st in (401, 403), st)
    sql("UPDATE driver_app_state SET seen_at = DATE_SUB(NOW(), INTERVAL 15 DAY) WHERE user_id=%d" % drv_id)
    check("silent for 15 days and not chosen: not listed", row(drv_id) is None)
finally:
    call("admin_native_driver_save", {"remove_id": new_id}, admin)
    sql("DELETE FROM push_subscriptions WHERE user_id=%d" % drv_id)
    sql("DELETE FROM driver_app_state WHERE user_id IN (%d, %d)" % (drv_id, new_id))
    sql("DELETE FROM app_hub_settings WHERE setting_key LIKE 'native\\_driver\\_%'")
    sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%'")

print("\n%s" % ("ALL PASS" if not fails else "FAILED: " + ", ".join(fails)))
sys.exit(1 if fails else 0)
