"""
A shop registers itself (sell.etel.et): name, phone, password and business. It is "pending" until an admin verifies it; the owner can sign in
with phone and password; a phone that already has an account is refused and that account is not changed.

Needs the running API (php -S ... -t .) and a throwaway test database. Skips cleanly without a database.
"""
import json
import os
import random
import sys
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

API_URL = os.environ.get("ETEL_API_URL", "http://127.0.0.1:8765/api/boot.php")
TAIL = str(int(time.time()))[-6:]


def new_phone():
    """Random: other smokes build numbers from the clock and share this database."""
    return "09%08d" % random.SystemRandom().randrange(10 ** 8)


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


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

# Earlier smokes share the sign-up limit of this address: start from a clean count.
etel_test_db.run_sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%'")

shop = {"name": "Self Owner", "phone": new_phone(), "password": "ownerpass123", "business_name": "Self Cafe " + TAIL,
        "service_type": "cafe", "address": "Tabor Road, Hawassa", "lat": 7.0512, "lng": 38.485}
for key, value, label in (("password", "short", "a short password"), ("phone", "123", "a bad phone"), ("service_type", "bank", "an unknown kind"),
                          ("business_name", "", "no business name"), ("name", "", "no owner name"), ("lat", "", "no map pin")):
    st, res = call("sg_self_register", dict(shop, **{key: value}))
    check(label + " is refused", res.get("success") is False and st == 400, (st, res))

st, res = call("sg_self_register", shop)
token = data(res).get("token")
check("a new shop registers without an account", res.get("success") is True and token and data(res)["user"]["role"] == "service_giver", (st, res))
_o, row, _e = etel_test_db.query_text("SELECT sg.status, u.role FROM service_givers sg JOIN users u ON u.id = sg.user_id WHERE sg.business_name = '%s'" % shop["business_name"])
check("it waits for the admin", row.split() == ["pending", "service_giver"], (row, _e))
_o, row, _e = etel_test_db.query_text("SELECT zone, ROUND(lat,4) FROM service_givers WHERE business_name = '%s'" % shop["business_name"])
check("the area comes from the address and the pin is kept", row.strip().split("\t") == ["Tabor Road", "7.0512"], (row, _e))
st, res = call("sg_golive", {}, token)
check("the new token opens the business app", res.get("success") is True and data(res).get("status") == "pending", (st, res))
st, res = call("sg_login", {"phone": shop["phone"], "password": shop["password"]})
check("the owner signs in with phone and password", res.get("success") is True and data(res)["user"]["role"] == "service_giver", (st, res))

st, res = call("sg_self_register", dict(shop, business_name="Second " + TAIL))
check("the same number twice is refused", res.get("success") is False, (st, res))
cust_phone = new_phone()
st, res = call("register", {"name": "Plain Cust", "phone": cust_phone, "password": "custpass123"})
check("a plain customer signs up first", res.get("success") is True, (st, res))
st, res = call("sg_self_register", dict(shop, phone=cust_phone, business_name="Taken " + TAIL))
check("a customer's number is refused", res.get("success") is False, (st, res))
_o, role, _e = etel_test_db.query_text("SELECT role FROM users WHERE name = 'Plain Cust' AND phone LIKE '%%%s'" % cust_phone[1:])
check("and that customer is not changed", role.strip() == "customer", (role, _e))

etel_test_db.run_sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%'")
if fails:
    print("FAILED: " + ", ".join(fails))
    sys.exit(1)
print("ALL PASS")
