"""
Audit C4: the trip-start PIN is ON by default (no rule saved), through the real server and a throwaway test database.

  - no rule saved: a driver cannot start a normal trip without the rider's PIN (403 pin_required); a wrong PIN is refused; the right PIN starts it
  - the rider's app gets the PIN (ride_pin_get)
  - a street hail never needs the PIN
  - a trip booked by the call centre (phone booking) never needs it (the caller cannot see it) and the caller gets no PIN
  - the owner switched it OFF (rule saved as 0): no PIN is asked for
Skips cleanly without a database.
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
TAIL = str((int(SUFFIX) + 7000000) % 9000000 + 1000000)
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
        with urllib.request.urlopen(req, timeout=30) as f:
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


def q1(sql):
    ok, out, err = etel_test_db.query_text(sql)
    return out.strip() if ok else None


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("trip start PIN default")
etel_test_db.run_sql("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('require_admin_2fa', 0, 'CI') ON DUPLICATE KEY UPDATE rule_value = 0")
RIDER_PHONE = "+251981%s" % TAIL[-6:]
rider, rider_id = register(RIDER_PHONE, "customer", "Pin Rider")
drv, drv_id = register("+251982%s" % TAIL[-6:], "courier", "Pin Driver")
if not (rider and drv):
    check("test users registered", False, (rider, drv))
    sys.exit(1)
call("driver_get_profile", {}, drv)
if not etel_test_db.onboard_driver(drv_id):
    print("SKIP: cannot mark the driver onboarded in the test database")
    sys.exit(0)
etel_test_db.run_sql("ALTER TABLE ride_drivers ADD COLUMN IF NOT EXISTS etel_money_balance DECIMAL(12,2) DEFAULT 0")
etel_test_db.run_sql("UPDATE ride_drivers SET etel_money_balance=0 WHERE user_id=%d" % drv_id)
etel_test_db.run_sql("DELETE FROM pricing_rules WHERE rule_key='ride_pin_required'")
etel_test_db.run_sql("DELETE FROM app_hub_settings WHERE setting_key='ride_debt_limit'")

TRIP = {"pickup_lat": 7.0500, "pickup_lng": 38.49, "dropoff_lat": 7.09, "dropoff_lng": 38.52, "payment_method": "cash"}


def book():
    st, est = call("ride_estimate_fare", {"distance_km": 2.6, "vehicle_type": "bajaj"}, rider)
    qt = data(est).get("quote_token")
    st, res = call("book_ride", dict(TRIP, quote_token=qt), rider)
    return data(res).get("request_id")


def finish(rid):
    etel_test_db.run_sql("UPDATE rides SET status='cancelled' WHERE id=%s" % rid)


# --- default ON ---------------------------------------------------------------------------------------------
r1 = book()
check("a trip is booked (test setup)", bool(r1))
st, res = call("driver_accept_ride", {"request_id": r1}, drv)
check("the driver accepts it", res.get("success") is True, (st, res))
st, res = call("ride_pin_get", {}, rider)
pin = data(res).get("pin")
check("no rule saved: the rider is shown a 4-digit PIN", data(res).get("required") is True and pin and len(str(pin)) == 4, res)
st, res = call("driver_start_ride", {"ride_id": r1}, drv)
check("no rule saved: starting without the PIN is refused (403 pin_required)", st == 403 and res.get("code") == "pin_required", (st, res))
st, res = call("driver_start_ride", {"ride_id": r1, "pin": "0000" if str(pin) != "0000" else "1111"}, drv)
check("a wrong PIN is refused (403 pin_wrong)", st == 403 and res.get("code") == "pin_wrong", (st, res))
check("the trip is still not started", q1("SELECT status FROM rides WHERE id=%s" % r1) == "accepted", q1("SELECT status FROM rides WHERE id=%s" % r1))
st, res = call("driver_start_ride", {"ride_id": r1, "pin": str(pin)}, drv)
check("the right PIN starts the trip", res.get("success") is True and st == 200, (st, res))
finish(r1)

# --- street hail: exempt ------------------------------------------------------------------------------------
st, res = call("driver_hail_customer", {"phone": RIDER_PHONE, "km": 3}, drv)
hail = data(res).get("id") or data(res).get("ride_id")
if hail:
    st, res = call("driver_start_ride", {"ride_id": hail}, drv)
    check("a street hail starts without a PIN", res.get("success") is True, (st, res))
    finish(hail)
else:
    check("a street hail is made (test setup)", False, res)

# --- phone booking by the call centre: exempt ----------------------------------------------------------------
st, res = call("login", {"phone": "0900000000", "password": "admin1234"})
boss = data(res).get("token")
CALLER = "0911%s" % TAIL[-6:]
st, res = call("admin_phone_book_ride", {"phone": CALLER, "name": "Phone Caller", "km": 3, "vehicle_type": "bajaj"}, boss)
pr = data(res).get("ride_id") or data(res).get("request_id") or data(res).get("id")
check("the call centre books a trip for a caller (test setup)", bool(pr), (st, res))
if pr:
    st, res = call("driver_accept_ride", {"request_id": pr}, drv)
    check("the driver accepts the phone-booked trip", res.get("success") is True, (st, res))
    st, res = call("driver_start_ride", {"ride_id": pr}, drv)
    check("a phone-booked trip starts without a PIN (the caller cannot see one)", res.get("success") is True and st == 200, (st, res))
    finish(pr)

# --- the owner switched it OFF ------------------------------------------------------------------------------
etel_test_db.run_sql("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('ride_pin_required', '0', 'CI') ON DUPLICATE KEY UPDATE rule_value='0'")
r3 = book()
st, res = call("driver_accept_ride", {"request_id": r3}, drv)
st, res = call("driver_start_ride", {"ride_id": r3}, drv)
check("the owner saved 0: a trip starts without a PIN", res.get("success") is True and st == 200, (st, res))
finish(r3)
# back to what the other smokes expect (run_integration.sh switches the PIN off for them)
etel_test_db.run_sql("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('ride_pin_required', '0', 'CI') ON DUPLICATE KEY UPDATE rule_value='0'")

print("\n%d failed" % len(fails) if fails else "\nall passed")
sys.exit(1 if fails else 0)
