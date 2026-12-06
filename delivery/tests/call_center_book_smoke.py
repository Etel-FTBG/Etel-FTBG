"""
Call Center Agent can BOOK a ride for a caller and cancel it only BEFORE a driver accepts (capability rides.book), through the real server.

  - a staff member holding only rides.book (+ rides.view) books a ride by phone, and can cancel a searching ride, is REFUSED on cancel once accepted, on manual complete and on the other ride changes
  - rides.manage still books (nothing was taken from the Ride Manager); a Finance Officer is refused on phone booking
  - the ready-made Call Center Agent role holds rides.book and NOT rides.manage
  - the one-time upgrade adds rides.book to an OLDER Call Center Agent row once, leaves an edited role alone, and never adds it again after it was removed
Uses the seeded demo admin (0900000000, unrestricted). Skips cleanly without a database.
"""
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

BASE = os.environ.get("ETEL_API_BASE", "http://127.0.0.1:8765/api/")
fails = []


def check(name, cond, detail=""):
    print(("  PASS  " if cond else "  FAIL  ") + name + ("" if cond else "  -> " + str(detail)[:300]))
    if not cond:
        fails.append(name)


def call(action, body=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(BASE + "boot.php", data=json.dumps(dict(body or {}, action=action)).encode(), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=60) as f:
            return f.status, json.loads(f.read().decode())
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode())
        except Exception:
            return e.code, {}


def q(sql):
    c = etel_test_db._cfg()
    env = dict(os.environ, MYSQL_PWD=c["pass"])
    r = subprocess.run(["mysql", "-h", c["host"], "-u", c["user"], c["name"], "-N", "-B", "-e", sql], capture_output=True, text=True, env=env, timeout=30)
    return [ln.split("\t") for ln in r.stdout.strip().splitlines() if ln != ""]


def login(phone, pw):
    st, r = call("login", {"phone": phone, "password": pw})
    return (r.get("data") or {}).get("token") if isinstance(r.get("data"), dict) else None


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("call center can book, cannot cancel")
TAIL = str(int(time.time()) % 100000).zfill(5)
etel_test_db.run_sql("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('require_admin_2fa', 0, 'CI') ON DUPLICATE KEY UPDATE rule_value = 0")
etel_test_db.run_sql("DELETE FROM login_attempts")
boss = login("0900000000", "admin1234")
if not boss:
    check("the seeded admin can sign in", False)
    sys.exit(1)

# a fresh start: the ready-made roles are made by the server, and the one-time flags are clear
etel_test_db.run_sql("DELETE FROM pricing_rules WHERE rule_key IN ('staff_roles_seeded','staff_roles_v2')")
etel_test_db.run_sql("DELETE FROM role_permissions WHERE role_name IN ('Call Center Agent','Finance Officer','Ride Manager','Smoke Book Only')")
st, r = call("admin_staff_overview", {}, boss)   # makes the roles
roles = {x["name"]: x["capabilities"] for x in (r.get("data") or {}).get("roles", [])}
cc = roles.get("Call Center Agent", [])
check("the ready-made Call Center Agent holds rides.book", "rides.book" in cc, cc)
check("... and does NOT hold rides.manage", "rides.manage" not in cc, cc)
check("the Ride Manager still holds rides.manage", "rides.manage" in roles.get("Ride Manager", []), roles.get("Ride Manager"))

etel_test_db.run_sql("DELETE FROM users WHERE phone IN ('0911000791','0911000792','0911000793')")
for ph, nm, role in (("0911000791", "Smoke Call Center", "Call Center Agent"), ("0911000792", "Smoke Finance", "Finance Officer"), ("0911000793", "Smoke Ride Mgr", "Ride Manager")):
    st, r = call("admin_create_user", {"phone": ph, "password": "Smoke-pass-" + ph[-3:], "role": "admin", "name": nm}, boss)
    check("test staff %s made" % nm, st == 200, (st, r))
    etel_test_db.run_sql("UPDATE users SET staff_role='%s', is_etelgroup_managed=1 WHERE phone='%s'" % (role, ph))
cct = login("0911000791", "Smoke-pass-791")
fin = login("0911000792", "Smoke-pass-792")
mgr = login("0911000793", "Smoke-pass-793")

# ---- the call center agent books ----
st, r = call("admin_phone_book_ride", {"phone": "09144%s" % TAIL, "name": "Caller One", "vehicle_type": "bajaj", "km": 3, "open": 0}, cct)
rid = ((r.get("data") or {}).get("ride_id"))
check("the Call Center Agent books a ride by phone", st == 200 and r.get("success") and rid, (st, r))
# ---- cancel only BEFORE a driver accepts; other changes refused ----
for action, body in (("admin_manual_complete_ride", {"ride_id": rid}), ("admin_ride_offers_save", {}), ("admin_ride_area_delete", {"id": 1})):
    st, r = call(action, body, cct)
    check("the Call Center Agent is refused on " + action, st == 403 and not r.get("success"), (st, r))
st, r = call("admin_cancel_ride", {"ride_id": rid}, cct)
check("the Call Center Agent CAN cancel a ride still searching", st == 200 and r.get("success"), (st, r))
check("... and the ride is now cancelled", q("SELECT status FROM rides WHERE id=%d" % int(rid or 0)) == [["cancelled"]], q("SELECT status FROM rides WHERE id=%d" % int(rid or 0)))
st, r = call("admin_phone_book_ride", {"phone": "09177%s" % TAIL, "name": "Caller Two", "vehicle_type": "bajaj", "km": 3, "open": 0}, cct)
rid2 = ((r.get("data") or {}).get("ride_id"))
check("a second ride is booked", st == 200 and rid2, (st, r))
etel_test_db.run_sql("UPDATE rides SET status='accepted' WHERE id=%d" % int(rid2 or 0))
st, r = call("admin_cancel_ride", {"ride_id": rid2}, cct)
check("the Call Center Agent is REFUSED once a driver accepted", st == 403 and not r.get("success"), (st, r))
check("... and the accepted ride is untouched", q("SELECT status FROM rides WHERE id=%d" % int(rid2 or 0)) == [["accepted"]], q("SELECT status FROM rides WHERE id=%d" % int(rid2 or 0)))
rid = rid2
# ---- others ----
st, r = call("admin_phone_book_ride", {"phone": "09155%s" % TAIL, "vehicle_type": "bajaj", "km": 2, "open": 0}, fin)
check("a Finance Officer is refused on phone booking", st == 403, (st, r))
st, r = call("admin_cancel_ride", {"ride_id": rid}, mgr)
check("the Ride Manager (rides.manage) can still cancel an accepted ride", st == 200 and r.get("success"), (st, r))
st, r = call("admin_phone_book_ride", {"phone": "09166%s" % TAIL, "vehicle_type": "bajaj", "km": 2, "open": 0}, mgr)
check("the Ride Manager can still book", st == 200 and r.get("success"), (st, r))

# ---- the one-time upgrade of an OLDER Call Center Agent row ----
etel_test_db.run_sql("DELETE FROM pricing_rules WHERE rule_key = 'staff_roles_v2'")
etel_test_db.run_sql("UPDATE role_permissions SET capabilities='[\"support.view\",\"support.manage\",\"orders.view\",\"rides.view\",\"users.view\"]' WHERE role_name='Call Center Agent'")
call("admin_staff_overview", {}, boss)
c1 = q("SELECT capabilities FROM role_permissions WHERE role_name='Call Center Agent'")[0][0]
check("an older Call Center Agent row gets rides.book once", "rides.book" in c1 and "rides.manage" not in c1, c1)
# somebody removes it on purpose: it must NOT come back
etel_test_db.run_sql("UPDATE role_permissions SET capabilities='[\"support.view\",\"support.manage\"]' WHERE role_name='Call Center Agent'")
call("admin_staff_overview", {}, boss)
c2 = q("SELECT capabilities FROM role_permissions WHERE role_name='Call Center Agent'")[0][0]
check("after it was removed on purpose it is not added again", "rides.book" not in c2, c2)
# an edited role that already manages rides is left alone
etel_test_db.run_sql("DELETE FROM pricing_rules WHERE rule_key = 'staff_roles_v2'")
etel_test_db.run_sql("UPDATE role_permissions SET capabilities='[\"support.view\",\"rides.manage\"]' WHERE role_name='Call Center Agent'")
call("admin_staff_overview", {}, boss)
c3 = q("SELECT capabilities FROM role_permissions WHERE role_name='Call Center Agent'")[0][0]
check("a role that already has rides.manage is left alone", c3 == '["support.view","rides.manage"]', c3)

# put the ready-made row back for the other tests
etel_test_db.run_sql("DELETE FROM role_permissions WHERE role_name IN ('Call Center Agent','Finance Officer','Ride Manager')")
etel_test_db.run_sql("DELETE FROM pricing_rules WHERE rule_key IN ('staff_roles_seeded','staff_roles_v2')")
call("admin_staff_overview", {}, boss)
print("")
if fails:
    print("%d FAILED:" % len(fails))
    for f in fails:
        print("  - " + f)
    sys.exit(1)
print("all passed")
