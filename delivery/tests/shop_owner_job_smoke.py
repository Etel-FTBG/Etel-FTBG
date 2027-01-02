"""
A courier who also owns a shop: the shop screens and actions work for them, their courier job is unchanged, a courier without a shop is still
refused, and the shop tab of the sign-in lets the owner in.

Needs the running API (php -S ... -t .) and a throwaway test database. Skips cleanly without a database.
"""
import json
import os
import random
import sys
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

API_URL = os.environ.get("ETEL_API_URL", "http://127.0.0.1:8765/api/boot.php")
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
etel_test_db.run_sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%'")


def courier(name):
    phone = "09%08d" % random.SystemRandom().randrange(10 ** 8)
    st, res = call("register", {"name": name, "phone": phone, "password": "courier123", "role": "courier"})
    return data(res).get("token"), data(res).get("user_id"), phone


owner, owner_id, owner_phone = courier("Courier With Shop")
plain, _pid, plain_phone = courier("Courier Alone")
biz = "Courier Cafe %d" % owner_id
etel_test_db.run_sql("INSERT INTO service_givers (user_id, service_giver_code, business_name, service_type, vehicle_type, zone, address, identification_number, status, is_online, average_rating, total_deliveries, completed_deliveries, failed_deliveries, total_earnings, rating_count, created_at) "
                     "VALUES (%d, 'SG-T%d', '%s', 'cafe', 'on_foot', 'Piazza', 'x', '', 'verified', 0, 0, 0, 0, 0, 0, 0, NOW())" % (owner_id, owner_id, biz))

st, res = call("sg_profile", {}, owner)
check("the courier opens their own shop", res.get("success") is True and (data(res).get("service_giver") or {}).get("business_name") == biz, (st, res))
st, res = call("sg_orders", {}, owner)
check("and sees its orders", res.get("success") is True, (st, res))
st, res = call("courier_get_profile", {}, owner)
check("the courier job still works", res.get("success") is True, (st, res))
st, res = call("sg_profile", {}, plain)
check("a courier without a shop is refused", res.get("success") is False and st == 403, (st, res))
_o, role, _e = etel_test_db.query_text("SELECT role FROM users WHERE id = %d" % owner_id)
check("the account is still a courier", role.strip() == "courier", (role, _e))
st, res = call("login", {"phone": owner_phone, "password": "courier123", "role": "service_giver"})
check("the shop tab lets the owner in", res.get("success") is True, (st, res))
st, res = call("login", {"phone": plain_phone, "password": "courier123", "role": "service_giver"})
check("the shop tab still refuses a courier without a shop", res.get("success") is False, (st, res))

etel_test_db.run_sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%'")
if fails:
    print("FAILED: " + ", ".join(fails))
    sys.exit(1)
print("ALL PASS")
