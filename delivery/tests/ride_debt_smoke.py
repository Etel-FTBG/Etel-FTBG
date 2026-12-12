"""
Audit C3: a driver's unpaid commission has a limit.

The commission is taken from the driver's Etel money balance on every trip. The balance may go below zero (the driver owes
Etel). Before, there was no limit. Now: over the limit (owner setting ride_debt_limit, default ETB 500, 0 = off) the driver
cannot accept CASH trips, counter a cash offer, or start a street hail. Wallet trips still work. After a top-up the driver
is free again. The driver app reads the numbers with driver_get_debt. The owner sets the limit with admin_hub_settings_save.

Needs the running API (php -S ... -t .) and a throwaway test database. Skips cleanly without a database.
Needs the seeded demo admin and require_admin_2fa = 0 for the owner-setting checks (run_integration.sh sets it).
"""
import json
import os
import sys
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

API_URL = os.environ.get("ETEL_API_URL", "http://127.0.0.1:8765/api/boot.php")
SUFFIX = str(int(time.time()))
TAIL = str((int(SUFFIX) + 6000000) % 9000000 + 1000000)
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

print("driver debt limit")
RIDER_PHONE = "+251971%s" % TAIL[-6:]
rider, rider_id = register(RIDER_PHONE, "customer", "Debt Rider")
drv, drv_id = register("+251972%s" % TAIL[-6:], "courier", "Debt Driver")
if not (rider and drv):
    check("test users registered", False, (rider, drv))
    sys.exit(1)
call("driver_get_profile", {}, drv)
if not etel_test_db.onboard_driver(drv_id):
    print("SKIP: cannot mark the driver onboarded in the test database")
    sys.exit(0)
# the balance column is added by the app the first time a trip is paid; make sure it is there
etel_test_db.run_sql("ALTER TABLE ride_drivers ADD COLUMN IF NOT EXISTS etel_money_balance DECIMAL(12,2) DEFAULT 0")
etel_test_db.run_sql("DELETE FROM app_hub_settings WHERE setting_key='ride_debt_limit'")

TRIP = {"pickup_lat": 7.0500, "pickup_lng": 38.49, "dropoff_lat": 7.09, "dropoff_lng": 38.52, "payment_method": "cash"}


def book(pm="cash"):
    st, est = call("ride_estimate_fare", {"distance_km": 2.6, "vehicle_type": "bajaj"}, rider)
    qt = data(est).get("quote_token")
    st, res = call("book_ride", dict(TRIP, quote_token=qt, payment_method=pm), rider)
    return data(res).get("request_id")


def set_balance(b):
    etel_test_db.run_sql("UPDATE ride_drivers SET etel_money_balance=%s WHERE user_id=%d" % (b, drv_id))


def reset_rides():
    etel_test_db.run_sql("UPDATE rides SET status='cancelled' WHERE passenger_id=%d AND status IN ('searching','accepted')" % rider_id)


# --- default limit 500 ----------------------------------------------------------------------------------------
set_balance(-600)
r1 = book()
check("a cash trip is booked (test setup)", bool(r1))
st, res = call("driver_get_debt", {}, drv)
d = data(res)
check("driver_get_debt: owes 600, limit 500 (default), blocked", res.get("success") is True and d.get("owed") == 600 and d.get("limit") == 500 and d.get("blocked") is True, (st, res))
st, res = call("driver_accept_ride", {"request_id": r1}, drv)
check("over the limit: a cash trip cannot be accepted (402, debt_limit)", st == 402 and res.get("reason") == "debt_limit" and res.get("success") is False, (st, res))
check("the message tells the driver how much is owed", "600" in str(res.get("message")), res)
check("the trip is still open for other drivers", q1("SELECT status FROM rides WHERE id=%s" % r1) == "searching", q1("SELECT status FROM rides WHERE id=%s" % r1))

# counter offer on a cash trip with a rider offer
etel_test_db.run_sql("UPDATE rides SET rider_offer=ROUND(fare_final*0.8) WHERE id=%s" % r1)
st, res = call("driver_counter_offer", {"request_id": r1, "price": 9999}, drv)
check("over the limit: a counter-offer on a cash trip is refused too", st == 402 and res.get("reason") == "debt_limit", (st, res))

# street hail
st, res = call("driver_hail_customer", {"phone": RIDER_PHONE, "km": 3}, drv)
check("over the limit: a street hail (cash) is refused", st == 402 and res.get("reason") == "debt_limit", (st, res))

# wallet trip still works
etel_test_db.run_sql("UPDATE rides SET payment_method='wallet' WHERE id=%s" % r1)
st, res = call("driver_accept_ride", {"request_id": r1}, drv)
check("over the limit: a WALLET trip can still be accepted", res.get("success") is True and st == 200, (st, res))
reset_rides()

# --- under the limit ------------------------------------------------------------------------------------------
set_balance(-400)
r2 = book()
st, res = call("driver_get_debt", {}, drv)
check("owing 400 of 500: not blocked, 100 left", data(res).get("blocked") is False and data(res).get("left") == 100, res)
st, res = call("driver_accept_ride", {"request_id": r2}, drv)
check("under the limit: a cash trip is accepted", res.get("success") is True and st == 200, (st, res))
reset_rides()

# --- positive balance and exact limit -------------------------------------------------------------------------
set_balance(50)
st, res = call("driver_get_debt", {}, drv)
check("a positive balance owes nothing", data(res).get("owed") == 0 and data(res).get("blocked") is False, res)
set_balance(-500)
st, res = call("driver_get_debt", {}, drv)
check("owing exactly the limit is not yet blocked", data(res).get("blocked") is False, res)
set_balance(-500.5)
st, res = call("driver_get_debt", {}, drv)
check("half a birr over the limit is blocked", data(res).get("blocked") is True, res)

# --- top-up frees the driver ----------------------------------------------------------------------------------
set_balance(-600)
r3 = book()
st, res = call("driver_accept_ride", {"request_id": r3}, drv)
check("blocked again at 600 (setup)", st == 402, (st, res))
set_balance(-100)
st, res = call("driver_accept_ride", {"request_id": r3}, drv)
check("after paying (balance -100) the same cash trip is accepted", res.get("success") is True and st == 200, (st, res))
reset_rides()

# --- the owner's setting --------------------------------------------------------------------------------------
etel_test_db.run_sql("INSERT INTO app_hub_settings (setting_key, setting_value) VALUES ('ride_debt_limit','200') ON DUPLICATE KEY UPDATE setting_value='200'")
set_balance(-250)
st, res = call("driver_get_debt", {}, drv)
check("owner setting 200: owing 250 is blocked", data(res).get("limit") == 200 and data(res).get("blocked") is True, res)
etel_test_db.run_sql("UPDATE app_hub_settings SET setting_value='0' WHERE setting_key='ride_debt_limit'")
set_balance(-99999)
r4 = book()
st, res = call("driver_get_debt", {}, drv)
check("owner setting 0 = off: never blocked", data(res).get("limit") == 0 and data(res).get("blocked") is False, res)
st, res = call("driver_accept_ride", {"request_id": r4}, drv)
check("limit off: a cash trip is accepted at any debt", res.get("success") is True, (st, res))
reset_rides()
etel_test_db.run_sql("DELETE FROM app_hub_settings WHERE setting_key='ride_debt_limit'")

# --- the setting can be saved by the owner admin, and bad values are refused ----------------------------------
s, r = call("login", {"phone": "0900000000", "password": "admin1234"})
admin = (r.get("data") or {}).get("token")
if not admin:
    print("  SKIP no seeded demo admin (or two-step is on); owner-setting save not checked")
else:
    st, res = call("admin_hub_settings_save", {"settings": {"ride_debt_limit": "750"}}, admin)
    check("the owner admin can save the limit", res.get("success") is True, (st, res))
    check("and it is stored", q1("SELECT setting_value FROM app_hub_settings WHERE setting_key='ride_debt_limit'") == "750")
    st, res = call("admin_hub_settings_save", {"settings": {"ride_debt_limit": "abc"}}, admin)
    check("a bad value is refused", res.get("success") is False and st == 422, (st, res))
    st, res = call("admin_hub_settings_save", {"settings": {"ride_debt_limit": "-5"}}, admin)
    check("a negative value is refused", res.get("success") is False and st == 422, (st, res))
    st, res = call("admin_driver_trust", {}, admin)
    debt = (data(res).get("debt") or {})
    check("the Driver trust panel returns the limit", debt.get("limit") == 750 and "drivers" in debt, res)
    call("admin_hub_settings_save", {"settings": {"ride_debt_limit": ""}}, admin)
    check("an empty value goes back to the default", q1("SELECT COUNT(*) FROM app_hub_settings WHERE setting_key='ride_debt_limit'") == "0")

# only a signed-in driver can read it
st, res = call("driver_get_debt", {}, None)
check("driver_get_debt needs a sign-in", res.get("success") is False and st in (401, 403), (st, res))

print("")
print("FAILED: %d" % len(fails) if fails else "all passed")
sys.exit(1 if fails else 0)
