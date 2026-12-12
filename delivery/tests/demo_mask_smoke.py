"""
Demo accounts see masked phones and no document pictures (audit C2), through the real server.

  - the Super Admin sees the full phone and the licence picture link in the driver list and the user list
  - a demo account (Test period ON) gets the same screens with the phone masked (0911****44) and the licence link removed
  - a real staff member (not demo) is not changed
  - the signed private-file link is never handed to a demo account
Skips cleanly without a database.
"""
import json
import os
import subprocess
import sys
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

BASE = os.environ.get("ETEL_API_BASE", "http://127.0.0.1:8765/api/")
fails = []
PHONE = "0911667788"
LIC = "uploads/driver_licenses/mask_smoke_lic.jpg"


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
            return f.status, f.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


def jcall(action, body=None, token=None):
    st, txt = call(action, body, token)
    try:
        return st, json.loads(txt), txt
    except Exception:
        return st, {}, txt


def login(phone, pw):
    st, r, _ = jcall("login", {"phone": phone, "password": pw})
    return (r.get("data") or {}).get("token") if isinstance(r.get("data"), dict) else None


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("demo masking")
etel_test_db.run_sql("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('require_admin_2fa', 0, 'CI') ON DUPLICATE KEY UPDATE rule_value = 0")
etel_test_db.run_sql("DELETE FROM pricing_rules WHERE rule_key IN ('demo_test_period','staff_roles_seeded')")
etel_test_db.run_sql("DELETE FROM staff_members; DELETE FROM login_attempts")
etel_test_db.run_sql("DELETE FROM users WHERE name LIKE 'Demo - %%' OR phone IN ('%s','0911667789')" % PHONE)

boss = login("0900000000", "admin1234")
if not boss:
    check("the seeded admin can sign in", False)
    sys.exit(1)

# a driver with a phone and a licence picture
etel_test_db.run_sql("INSERT INTO users (name, phone, password_hash, role, active) VALUES ('Mask Smoke Driver', '%s', 'x', 'driver', 1)" % PHONE)
uid = etel_test_db.run_sql("SELECT id FROM users WHERE phone='%s'" % PHONE)
etel_test_db.run_sql("INSERT INTO ride_drivers (user_id, vehicle_type, vehicle_plate, license_photo_url, selfie_url) SELECT id, 'car', 'AA-1', '%s', '' FROM users WHERE phone='%s'" % (LIC, PHONE))

st, r, txt = jcall("admin_get_drivers", {}, boss)
check("the Super Admin sees the full phone", PHONE in txt, txt[:200])
check("the Super Admin gets a signed licence link (not the plain path)", "private_file.php" in txt, txt[:200])

# demo team + Test period ON
st, r, _ = jcall("admin_staff_demo_create", {}, boss)
made = (r.get("data") or {}).get("made", [])
gm = [m for m in made if m["role_name"] == "General Manager"]
check("a demo General Manager exists", bool(gm), r)
jcall("admin_staff_test_period_set", {"on": True}, boss)
dtok = login(gm[0]["phone"], gm[0]["password"])
check("the demo account signs in", bool(dtok))

st, r, txt = jcall("admin_get_drivers", {}, dtok)
check("the demo account can still open the driver list", st == 200 and r.get("success"), (st, txt[:200]))
check("the full phone is NOT in the demo answer", PHONE not in txt, txt[:300])
check("the phone is masked to 0911****88", "0911****88" in txt, txt[:300])
check("no licence picture link in the demo answer", "private_file.php" not in txt and "driver_licenses" not in txt, txt[:300])

st, r, txt = jcall("admin_get_users", {}, dtok)
# the list shows the newest 200 users, so look at the demo accounts themselves (always newest) instead of the test driver
check("the user list is masked for the demo account too", st == 200 and "0900****" in txt and "09001000" not in txt and PHONE not in txt, txt[:300])
st, r, txt_boss = jcall("admin_get_users", {}, boss)
check("... and the Super Admin sees the same list in full", st == 200 and "09001000" in txt_boss and "0900****" not in txt_boss, txt_boss[:200])

# a real staff member is not touched
etel_test_db.run_sql("INSERT INTO role_permissions (role_name, capabilities) VALUES ('Mask Smoke Real', '[\"users.view\"]') ON DUPLICATE KEY UPDATE capabilities = VALUES(capabilities)")
st, r, _ = jcall("admin_create_user", {"phone": "0911667789", "password": "Smoke-pass-789", "role": "admin", "name": "Mask Smoke Real"}, boss)
etel_test_db.run_sql("UPDATE users SET staff_role='Mask Smoke Real', is_etelgroup_managed=1 WHERE phone='0911667789'")
rtok = login("0911667789", "Smoke-pass-789")
st, r, txt = jcall("admin_get_drivers", {}, rtok)
check("a real staff member still sees the full phone", st == 200 and PHONE in txt, (st, txt[:200]))

# clean up
jcall("admin_staff_test_period_set", {"on": False}, boss)
etel_test_db.run_sql("DELETE FROM ride_drivers WHERE license_photo_url='%s'" % LIC)
etel_test_db.run_sql("DELETE FROM users WHERE phone IN ('%s','0911667789')" % PHONE)
etel_test_db.run_sql("DELETE FROM role_permissions WHERE role_name='Mask Smoke Real'")

print("\n%d failed" % len(fails) if fails else "\nall passed")
sys.exit(1 if fails else 0)
