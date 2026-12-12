"""
Admin "New phone order" (admin_phone_order_options / _customer / _create), through the real server and real tables:
only staff may use it, a known number finds its customer, a new number opens a customer account, the package is booked
like the customer app (price, pins, pending) and marked as a phone order, and bad input is refused.
The rows this test adds carry the description PHT- and the phones 0977001101 / 0977001102 and are removed at the end.

Needs the running API (php -S ... -t .) and a throwaway test database. Skips cleanly without a database.
"""
import datetime
import json
import os
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

BASE = os.environ.get("ETEL_API_BASE", "http://127.0.0.1:8765/api/")
fails = []


def check(name, cond, detail=""):
    print(("  PASS  " if cond else "  FAIL  ") + name + ("" if cond else "  -> " + str(detail)[:400]))
    if not cond:
        fails.append(name)


def call(action, body=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(BASE + "boot.php", data=json.dumps(dict(body or {}, action=action)).encode(), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as f:
            return f.status, json.loads(f.read().decode())
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode())
        except Exception:
            return e.code, {}


def sql(q):
    ok, why = etel_test_db.run_sql(q)
    if not ok:
        print("  sql failed: " + str(why)[:300])
    return ok


def one(q):
    res = etel_test_db.query_text(q)
    return (res[1] or "").strip() if res[0] else ""


PH_NEW = "0977001101"
PH_OTHER = "0977001102"


def cleanup():
    ids = one("SELECT GROUP_CONCAT(id) FROM orders WHERE pkg_desc LIKE 'PHT-%'")
    if ids and ids != "NULL":
        for t, c in (("order_courier_offers", "order_id"), ("order_push_log", "order_id"), ("order_assignments", "order_id")):
            sql("DELETE FROM " + t + " WHERE " + c + " IN (" + ids + ")")
    sql("DELETE FROM orders WHERE pkg_desc LIKE 'PHT-%'")
    sql("DELETE FROM users WHERE phone IN ('" + PH_NEW + "', '" + PH_OTHER + "')")


def pkg(phone, **kw):
    b = {"phone": phone, "name": "Phone Test", "pickup": {"address": "Test pickup", "zone": "Stadium"}, "drop": {"address": "Test drop", "zone": "Tabor"},
         "size": "small", "weight_kg": 1, "vehicle_class": "moto", "description": "PHT-box", "recipient_name": "Recipient Test",
         "recipient_phone": "0911000009", "payment_method": "cash", "ack_prohibited": True, "notes": "gate is blue"}
    b.update(kw)
    return b


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("admin phone order")
st, r = call("login", {"phone": "0900000000", "password": "admin1234"})
admin = (r.get("data") or {}).get("token")
st, r = call("login", {"phone": "+251911000001", "password": "etel1234"})
cust = (r.get("data") or {}).get("token")
if not (admin and cust):
    check("demo accounts can sign in", False, (bool(admin), bool(cust)))
    sys.exit(1)

for a in ("admin_phone_order_options", "admin_phone_order_customer", "admin_phone_order_create"):
    st, r = call(a, {})
    check(a + ": nobody signed in is refused", st == 401, (st, r))
    st, r = call(a, {}, cust)
    check(a + ": a customer is refused", st == 403, (st, r))

cleanup()
st, r = call("admin_phone_order_options", {}, admin)
d = r.get("data") or {}
check("options: an admin gets the form lists", st == 200 and "Stadium" in (d.get("zones") or []) and (d.get("sizes") or []) and (d.get("vehicles") or []), (st, str(r)[:300]))
check("options: payment methods are cash and transfers only", d.get("pay_methods") == ["cash", "telebirr", "abysinia", "cbe"], d.get("pay_methods"))

st, r = call("admin_phone_order_customer", {"phone": "0911000001"}, admin)
d = r.get("data") or {}
check("customer: a known number is found", st == 200 and d.get("found") is True and d.get("id"), (st, str(r)[:300]))
st, r = call("admin_phone_order_customer", {"phone": "+251 911 000 001"}, admin)
check("customer: another way of writing it is found too", st == 200 and (r.get("data") or {}).get("found") is True, (st, str(r)[:300]))
st, r = call("admin_phone_order_customer", {"phone": PH_NEW}, admin)
check("customer: a new number is not found", st == 200 and (r.get("data") or {}).get("found") is False, (st, str(r)[:300]))
st, r = call("admin_phone_order_customer", {"phone": "12345"}, admin)
check("customer: a bad number is 400", st == 400, (st, r))
check("customer: looking up opened no account", one("SELECT COUNT(*) FROM users WHERE phone = '" + PH_NEW + "'") == "0")

st, r = call("admin_phone_order_create", pkg(PH_NEW, ack_prohibited=False), admin)
check("create: without the 'no prohibited items' tick is 400", st == 400, (st, r))
check("create: a refused order opens no account", one("SELECT COUNT(*) FROM users WHERE phone = '" + PH_NEW + "'") == "0")
st, r = call("admin_phone_order_create", pkg(PH_NEW, recipient_name=""), admin)
check("create: no recipient name is 400", st == 400, (st, r))
st, r = call("admin_phone_order_create", pkg("abc"), admin)
check("create: a bad caller number is 400", st == 400, (st, r))
st, r = call("admin_phone_order_create", pkg("0900000000"), admin)
check("create: a staff number is refused", st == 400, (st, r))

before = one("SELECT COUNT(*) FROM users")
st, r = call("admin_phone_order_create", pkg(PH_NEW, payment_method="chapa"), admin)
d = r.get("data") or {}
check("create: a new number books the package", st == 200 and r.get("success") is True and d.get("order_id") and d.get("order_code", "").startswith("ETP-"), (st, str(r)[:400]))
check("create: the customer account was opened", d.get("customer_created") is True and one("SELECT COUNT(*) FROM users") == str(int(before) + 1), d)
row = one("SELECT CONCAT_WS('|', u.role, o.order_kind, o.status, o.payment_method, o.vehicle_class, LEFT(o.notes, 15), o.sender_phone) FROM orders o JOIN users u ON u.id = o.customer_id WHERE o.id = " + str(d.get("order_id") or 0))
check("create: stored as a customer package, pending, cash (online pay refused), marked as a phone order", row == "customer|package|pending|cash|moto|[Phone order] g|" + PH_NEW, row)
check("create: the notes keep what staff typed", "gate is blue" in one("SELECT notes FROM orders WHERE id = " + str(d.get("order_id") or 0)))
check("create: both pins exist", one("SELECT CONCAT(LENGTH(pickup_pin) > 0, LENGTH(delivery_pin) > 0) FROM orders WHERE id = " + str(d.get("order_id") or 0)) == "11")
st, q = call("customer_package_quote", {"pickup": {"address": "a", "zone": "Stadium"}, "drop": {"address": "b", "zone": "Tabor"}, "size": "small", "weight_kg": 1}, admin)
prices = dict((o["vehicle_class"], o["price"]) for o in ((q.get("data") or {}).get("options") or []))
check("create: the fee equals the app's quote for that vehicle", prices.get("moto") == d.get("delivery_fee"), (prices, d.get("delivery_fee")))

st, r = call("admin_phone_order_customer", {"phone": PH_NEW}, admin)
check("customer: the new number is found now", (r.get("data") or {}).get("found") is True, str(r)[:300])
st, r = call("admin_phone_order_create", pkg(PH_NEW, name="Other Name"), admin)
d2 = r.get("data") or {}
check("create: the same number again reuses the account", st == 200 and d2.get("customer_created") is False and d2.get("customer_id") == d.get("customer_id"), (st, str(r)[:300]))
check("create: still one account for that number", one("SELECT COUNT(*) FROM users WHERE phone = '" + PH_NEW + "'") == "1")

st, r = call("admin_phone_order_create", pkg(PH_OTHER, name="", payment_method="telebirr", speed="standard"), admin)
d3 = r.get("data") or {}
check("create: telebirr is allowed and a missing name falls back to the number", st == 200 and one("SELECT name FROM users WHERE phone = '" + PH_OTHER + "'") == PH_OTHER and one("SELECT payment_method FROM orders WHERE id = " + str(d3.get("order_id") or 0)) == "telebirr", (st, str(r)[:300]))

cleanup()
check("test rows removed", one("SELECT COUNT(*) FROM orders WHERE pkg_desc LIKE 'PHT-%'") == "0" and one("SELECT COUNT(*) FROM users WHERE phone IN ('" + PH_NEW + "','" + PH_OTHER + "')") == "0")

if fails:
    print("FAILED: %d" % len(fails))
    sys.exit(1)
print("admin phone order: all checks passed")
