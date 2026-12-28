"""
Driver cash-out REQUESTS to Telebirr / bank through the real server (api/lib/driver_payout_req.php, controllers/DriverPayoutReqController.php).
Checks: the amount is held at once, one open request at a time, smallest amount, balance limit, account checks, cancel and reject give the money back ONCE,
paid keeps it counted, a request cannot be decided twice, only staff can decide, only drivers can ask. Needs the running API and a throwaway test database.
Skips cleanly without a database. Everything is put back at the end.
"""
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
    print(("  PASS  " if cond else "  FAIL  ") + name + ("" if cond else "  -> " + str(detail)))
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


def q(sql):
    res = etel_test_db.query_text(sql)
    return res[1].strip() if res[0] else ""


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("driver cash-out requests")
st, r = call("login", {"phone": "+251911000002", "password": "etel1234"})
drv = (r.get("data") or {}).get("token")
st, r = call("login", {"phone": "+251911000001", "password": "etel1234"})
cust = (r.get("data") or {}).get("token")
st, r = call("login", {"phone": "0900000000", "password": "admin1234"})
adm = (r.get("data") or {}).get("token")
if not (drv and cust and adm):
    check("demo accounts can sign in", False, (bool(drv), bool(cust), bool(adm)))
    sys.exit(1)
UID = 3
check("the demo courier can be made a ride driver", etel_test_db.onboard_driver(UID))
CLEAR = "DELETE FROM login_attempts WHERE identifier LIKE 'drv_payout_req:%'"   # the 10-an-hour limit counts every try; this test makes more than that
etel_test_db.run_sql(CLEAR)
etel_test_db.run_sql("DELETE FROM driver_payout_requests")
etel_test_db.run_sql("UPDATE ride_drivers SET total_earnings = 1000, total_paid_out = 0 WHERE user_id = %d" % UID)


def paid_out():
    return float(q("SELECT total_paid_out FROM ride_drivers WHERE user_id = %d" % UID) or 0)


def req(amount, method="telebirr", acct="0911223344", name="Alem Tadesse", token=None):
    return call("driver_payout_request", {"amount": amount, "method": method, "account_number": acct, "account_name": name}, token or drv)


st, r = call("driver_payout_options", {})
check("no sign-in is refused", st == 401, st)
st, r = call("driver_payout_options", {}, cust)
check("a customer is refused", st == 403, (st, r))
st, r = call("driver_payout_options", {}, drv)
d = r.get("data") or {}
check("options: balance 1000, smallest 100, three ways, nothing waiting", st == 200 and d.get("available") == 1000 and d.get("min") == 100 and [w["key"] for w in d.get("ways", [])] == ["telebirr", "cbe", "abyssinia"] and d.get("open") is None, (st, r))

st, r = req(50)
check("under the smallest amount is refused", st == 400 and "smallest" in (r.get("message") or ""), (st, r))
st, r = req(5000)
check("more than the balance is refused", st == 400 and "balance" in (r.get("message") or ""), (st, r))
st, r = req(200, method="paypal")
check("an unknown way is refused", st == 400, (st, r))
st, r = req(200, acct="12345")
check("a Telebirr number that is not a phone number is refused", st == 400 and "Telebirr" in (r.get("message") or ""), (st, r))
st, r = req(200, method="cbe", acct="12ab")
check("a bank account with too few digits is refused", st == 400, (st, r))
st, r = req(200, name="A")
check("a missing account name is refused", st == 400, (st, r))
st, r = req(200, token=cust)
check("a customer cannot ask", st == 403, (st, r))
check("nothing was held by the refused tries", paid_out() == 0, paid_out())

st, r = req(300, acct="+251 911 22 33 44")
rid = (r.get("data") or {}).get("id")
check("a good Telebirr request is saved", st == 200 and rid and (r.get("data") or {}).get("held") is True, (st, r))
check("the amount is HELD at once (paid out 300) and the number is stored clean", paid_out() == 300 and q("SELECT account_number FROM driver_payout_requests WHERE id = %s" % rid) == "0911223344", (paid_out(),))
st, r = req(100)
check("a second request while one is waiting is refused", st == 409, (st, r))
st, r = call("driver_payout_options", {}, drv)
d = r.get("data") or {}
check("options now show the waiting request and the balance 700", d.get("available") == 700 and (d.get("open") or {}).get("id") == rid and (d.get("last") or {}).get("account_name") == "Alem Tadesse", d)

st, r = call("admin_payout_list", {}, drv)
check("a driver cannot see the staff list", st == 403, (st, r))
st, r = call("admin_payout_list", {}, adm)
rows = (r.get("data") or {}).get("requests") or []
check("staff see it with the driver's name", st == 200 and rows and rows[0]["id"] == rid and rows[0]["driver_name"] and (r["data"].get("waiting") == 1) and r["data"].get("waiting_amount") == 300, (st, r))
st, r = call("admin_payout_decide", {"id": rid, "decision": "paid", "reference": "TB123"}, drv)
check("a driver cannot decide", st == 403, (st, r))
st, r = call("admin_payout_decide", {"id": rid, "decision": "paid"}, adm)
check("paid needs a transfer reference", st == 400, (st, r))
st, r = call("admin_payout_decide", {"id": rid, "decision": "maybe", "reference": "x"}, adm)
check("an unknown decision is refused", st == 400, (st, r))
st, r = call("admin_payout_decide", {"id": rid, "decision": "paid", "reference": "TB123456"}, adm)
check("staff mark it paid with a reference", st == 200 and (r.get("data") or {}).get("status") == "paid", (st, r))
check("paid keeps the money counted as paid out (300)", paid_out() == 300, paid_out())
st, r = call("admin_payout_decide", {"id": rid, "decision": "rejected", "note": "late"}, adm)
check("a paid request cannot be decided again", st == 409, (st, r))
check("... and nothing came back", paid_out() == 300, paid_out())
st, r = call("driver_payout_cancel", {"id": rid}, drv)
check("a paid request cannot be cancelled", st == 409, (st, r))

# cancel returns the money once
st, r = req(150, method="cbe", acct="1000123456789")
rid2 = (r.get("data") or {}).get("id")
check("a CBE request is saved and held (450)", st == 200 and paid_out() == 450, (st, r, paid_out()))
st, r = call("driver_payout_cancel", {"id": rid2}, cust)
check("another user cannot cancel it", st in (403, 404), (st, r))
st, r = call("driver_payout_cancel", {"id": rid2}, drv)
check("the driver cancels while waiting: money back (300)", st == 200 and paid_out() == 300, (st, r, paid_out()))
st, r = call("driver_payout_cancel", {"id": rid2}, drv)
check("a second cancel does nothing (409) and returns nothing more", st == 409 and paid_out() == 300, (st, r, paid_out()))

# reject returns the money once, with the reason
st, r = req(400, method="abyssinia", acct="123456789")
rid3 = (r.get("data") or {}).get("id")
check("an Abyssinia request is saved and held (700)", st == 200 and paid_out() == 700, (st, r, paid_out()))
st, r = call("admin_payout_decide", {"id": rid3, "decision": "rejected"}, adm)
check("rejecting needs a reason", st == 400, (st, r))
st, r = call("admin_payout_decide", {"id": rid3, "decision": "rejected", "note": "Account name does not match"}, adm)
check("staff reject with a reason: money back (300)", st == 200 and paid_out() == 300, (st, r, paid_out()))
st, r = call("admin_payout_decide", {"id": rid3, "decision": "rejected", "note": "again"}, adm)
check("a second reject does nothing (409) and returns nothing more", st == 409 and paid_out() == 300, (st, r, paid_out()))
st, r = call("driver_payout_options", {}, drv)
d = r.get("data") or {}
hist = {h["id"]: h for h in d.get("history", [])}
check("history shows paid (with reference), cancelled and rejected (with reason)", hist.get(rid, {}).get("reference") == "TB123456" and hist.get(rid2, {}).get("status") == "cancelled" and hist.get(rid3, {}).get("note") == "Account name does not match", hist)
check("the balance is 700 again after the cancel and reject", d.get("available") == 700, d.get("available"))

# the whole balance can be asked for, and not one cent more
etel_test_db.run_sql(CLEAR)
st, r = req(700.01)
check("one cent over the balance is refused", st == 400, (st, r))
st, r = req(700)
check("the exact balance is accepted", st == 200 and paid_out() == 1000, (st, r, paid_out()))

etel_test_db.run_sql(CLEAR)
etel_test_db.run_sql("DELETE FROM driver_payout_requests")
etel_test_db.run_sql("UPDATE ride_drivers SET total_earnings = 0, total_paid_out = 0 WHERE user_id = %d" % UID)
print("")
print("%d failed" % len(fails) if fails else "all passed")
sys.exit(1 if fails else 0)
