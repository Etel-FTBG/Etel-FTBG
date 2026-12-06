"""
Staff & demo team, through the real server (php -S ... -t . and a throwaway test database).

  - a non-Super-Admin (a Finance Officer, an account with owner.only but not everything, a customer, nobody signed in) is REFUSED on EVERY staff action
  - the ready-made roles exist and the Super Admin role cannot be changed or deleted
  - "Create demo team": one account per role, each with its OWN strong password; only a hash is stored; the password is in no log line
  - demo sign-in is refused while the Test period is OFF; ON lets it in; OFF again ends the open session at once
  - a demo Finance Officer cannot open Roles, Staff, the 2FA rule, payouts or the Danger zone, even after its role is edited to "everything"
  - the DEMO flag shows in the audit log; System health shows a red row while the Test period is ON
  - "End test" removes every demo account (and needs the confirmation words)
Uses the seeded demo admin (0900000000, an unrestricted account = the Super Admin here). Skips cleanly without a database.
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
STAFF_ACTIONS = [
    ("admin_staff_overview", {}),
    ("admin_staff_demo_create", {}),
    ("admin_staff_demo_reset_password", {"user_id": 1}),
    ("admin_staff_test_period_set", {"on": 1}),
    ("admin_staff_demo_end", {"confirm": "END TEST"}),
    ("admin_staff_lookup", {"identifier": "0911000000"}),
    ("admin_staff_add", {"identifier": "0911000000", "role_name": "Finance Officer"}),
    ("admin_staff_set_role", {"user_id": 1, "role_name": "Finance Officer"}),
    ("admin_staff_set_status", {"user_id": 1, "status": "suspended"}),
    ("admin_staff_remove", {"user_id": 1, "confirm": True}),
]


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
    """One value or all rows (tab separated) from the test database."""
    c = etel_test_db._cfg()
    env = dict(os.environ, MYSQL_PWD=c["pass"])
    r = subprocess.run(["mysql", "-h", c["host"], "-u", c["user"], c["name"], "-N", "-B", "-e", sql], capture_output=True, text=True, env=env, timeout=30)
    return [ln.split("\t") for ln in r.stdout.strip().splitlines() if ln != ""]


def login(phone, pw):
    st, r = call("login", {"phone": phone, "password": pw})
    return st, r, (r.get("data") or {}).get("token") if isinstance(r.get("data"), dict) else None


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("staff and demo team")
etel_test_db.run_sql("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('require_admin_2fa', 0, 'CI') ON DUPLICATE KEY UPDATE rule_value = 0")
etel_test_db.run_sql("DELETE FROM pricing_rules WHERE rule_key IN ('demo_test_period','staff_roles_seeded')")
etel_test_db.run_sql("DELETE FROM staff_members; DELETE FROM staff_audit_log; DELETE FROM login_attempts")
etel_test_db.run_sql("DELETE FROM users WHERE name LIKE 'Demo - %' OR phone IN ('0911000771','0911000772')")
etel_test_db.run_sql("DELETE FROM role_permissions WHERE role_name IN ('Smoke Owner Only')")
# start from the ready-made roles as the server makes them (an earlier run may have edited one)
etel_test_db.run_sql("DELETE FROM role_permissions WHERE role_name IN ('Super Admin','General Manager','Operations Manager','Ride Manager','Delivery Manager','Driver Manager','Courier Manager','Dispatcher','Finance Officer','Safety / Traffic Officer','Call Center Agent','Customer Support','Field Agent Manager','Shop (Service giver) Manager','Marketing Manager','Reporting User (view only)')")

st, r, boss = login("0900000000", "admin1234")
if not boss:
    check("the seeded admin can sign in", False, (st, r))
    sys.exit(1)
st, r, cust = login("+251911000001", "etel1234")

# two non-Super-Admin staff: a Finance Officer, and one that has owner.only but NOT everything
etel_test_db.run_sql("INSERT INTO role_permissions (role_name, capabilities) VALUES ('Smoke Owner Only', '[\"owner.only\",\"orders.view\"]') ON DUPLICATE KEY UPDATE capabilities = VALUES(capabilities)")
st, r = call("admin_create_user", {"phone": "0911000771", "password": "Smoke-pass-771", "role": "admin", "name": "Smoke Finance"}, boss)
check("test staff account 1 made", st == 200, (st, r))
st, r = call("admin_create_user", {"phone": "0911000772", "password": "Smoke-pass-772", "role": "admin", "name": "Smoke Owner Only"}, boss)
check("test staff account 2 made", st == 200, (st, r))
etel_test_db.run_sql("UPDATE users SET staff_role='Finance Officer', is_etelgroup_managed=1 WHERE phone='0911000771'")
etel_test_db.run_sql("UPDATE users SET staff_role='Smoke Owner Only', is_etelgroup_managed=1 WHERE phone='0911000772'")

# ---- the roles exist (made once by the first staff call) ----
st, r = call("admin_staff_overview", {}, boss)
check("the Super Admin can open the staff overview", st == 200 and r.get("success"), (st, r))
d = r.get("data") or {}
names = [x["name"] for x in d.get("roles", [])]
want = ["Super Admin", "General Manager", "Operations Manager", "Ride Manager", "Delivery Manager", "Driver Manager", "Courier Manager", "Dispatcher", "Finance Officer",
        "Safety / Traffic Officer", "Call Center Agent", "Customer Support", "Field Agent Manager", "Shop (Service giver) Manager", "Marketing Manager", "Reporting User (view only)"]
check("all 16 ready-made roles exist", all(n in names for n in want), [n for n in want if n not in names])
check("the Test period starts OFF", d.get("test_period") is False, d.get("test_period"))
sa = [x for x in d.get("roles", []) if x["name"] == "Super Admin"]
check("Super Admin holds everything", sa and sa[0]["capabilities"] == ["*"], sa)

# ---- refused on EVERY staff action: other staff, owner.only-without-everything, a customer, nobody ----
st, r, fin = login("0911000771", "Smoke-pass-771")
st, r, own = login("0911000772", "Smoke-pass-772")
check("test staff can sign in", bool(fin) and bool(own), (bool(fin), bool(own)))
for label, tok, codes in (("a Finance Officer", fin, (403,)), ("an account with owner.only but not everything", own, (403,)), ("a customer", cust, (403,)), ("nobody signed in", None, (401,))):
    bad = []
    for action, body in STAFF_ACTIONS:
        st, r = call(action, body, tok)
        if st not in codes or r.get("success"):
            bad.append((action, st))
    check("%s is refused on every staff action (%d)" % (label, len(STAFF_ACTIONS)), not bad, bad)

# ---- the Super Admin role is locked ----
st, r = call("admin_update_role_permissions", {"role_name": "Super Admin", "capabilities": ["orders.view"]}, boss)
check("Super Admin cannot be lowered in Roles", st == 403, (st, r))
st, r = call("admin_update_role_permissions", {"role_name": "super admin", "capabilities": ["orders.view"]}, boss)
check("... also not by changing the letters", st == 403, (st, r))
rid = q("SELECT id FROM role_permissions WHERE role_name='Super Admin'")[0][0]
st, r = call("admin_delete_role_permissions", {"id": int(rid)}, boss)
check("Super Admin cannot be deleted", st == 403, (st, r))
check("the row is still there", q("SELECT capabilities FROM role_permissions WHERE role_name='Super Admin'") == [['["*"]']])

# ---- the Super Admin can only give a LOWER role ----
st, r = call("admin_staff_add", {"identifier": "0911000000", "role_name": "Super Admin"}, boss)
check("Super Admin cannot be given on the staff page", st == 422, (st, r))
st, r = call("admin_staff_add", {"identifier": "0911000000", "role_name": "No Such Role"}, boss)
check("an unknown role is refused", st == 422, (st, r))
st, r = call("admin_staff_lookup", {"identifier": "E0000"}, boss)
check("an unknown EtelID member gives a plain not-found (no crash)", st == 404 and r.get("success") is False, (st, r))

# ---- demo team ----
st, r = call("admin_staff_demo_create", {}, boss)
check("Create demo team works", st == 200 and r.get("success"), (st, r))
made = (r.get("data") or {}).get("made", [])
check("15 demo accounts (one per role, no demo Super Admin)", len(made) == 15 and not [m for m in made if m["role_name"] == "Super Admin"], len(made))
pws = [m["password"] for m in made]
check("every demo account has its OWN password", len(set(pws)) == 15, len(set(pws)))
check("every password is strong (16+ characters)", all(len(p) >= 16 for p in pws), min(len(p) for p in pws) if pws else 0)
check("names look like 'Demo - Finance Officer'", any(m["name"] == "Demo - Finance Officer" for m in made), [m["name"] for m in made][:3])
hashes = q("SELECT password_hash FROM users WHERE name LIKE 'Demo - %'")
check("only a hash is stored (bcrypt), never the password", len(hashes) == 15 and all(h[0].startswith("$2y$") and h[0] not in pws for h in hashes), hashes[:1])
st, r = call("admin_staff_overview", {}, boss)
text = json.dumps(r)
check("the overview never shows a password or a hash", not any(p in text for p in pws) and "$2y$" not in text, "")
log_text = json.dumps(q("SELECT detail FROM staff_audit_log"))
check("no password is in the audit log", not any(p in log_text for p in pws), "")
st, r = call("admin_staff_demo_create", {}, boss)
check("a second click makes no duplicates", len((r.get("data") or {}).get("made", [])) == 0 and len((r.get("data") or {}).get("skipped", [])) == 15, r)

fo = [m for m in made if m["role_name"] == "Finance Officer"][0]

# ---- Test period OFF: no demo sign-in ----
st, r, tok = login(fo["phone"], fo["password"])
check("demo sign-in is REFUSED while the Test period is OFF", st == 403 and not tok, (st, r))
st, r, tok = login(fo["phone"], "wrong-password-1234")
check("a wrong demo password gives the normal answer (does not reveal the switch)", st == 401, (st, r))

# ---- Test period ON ----
st, r = call("admin_staff_test_period_set", {"on": True}, boss)
check("the Super Admin switches the Test period ON", st == 200 and r["data"]["test_period"] is True, (st, r))
st, r, dtok = login(fo["phone"], fo["password"])
check("the demo Finance Officer can sign in now", st == 200 and bool(dtok), (st, r))
st, r = call("admin_get_my_capabilities", {}, dtok)
dd = r.get("data") or {}
check("the server says this account is a DEMO one", dd.get("demo") is True and dd.get("staff_role") == "Finance Officer", dd)
check("a demo Finance Officer keeps finance.view but holds no owner/money power",
      "finance.view" in dd.get("capabilities", []) and not [c for c in dd.get("capabilities", []) if c in ("owner.only", "finance.manage", "system.reset", "system.backup", "*")], dd.get("capabilities"))

# ---- a demo Finance Officer cannot open Roles, Staff, the 2FA rule, payouts, the Danger zone ----
LOCKED = [("admin_list_role_permissions", {}), ("admin_update_role_permissions", {"role_name": "Finance Officer", "capabilities": ["*"]}), ("admin_delete_role_permissions", {"id": 1}),
          ("admin_set_2fa_required", {"required": 0}), ("admin_get_2fa_rule", {}), ("admin_fa_payout_create", {}), ("admin_approve_etel_topup", {"id": 1}),
          ("system_reset_preview", {}), ("system_reset_execute", {})] + STAFF_ACTIONS
def locked_check(label, tok):
    bad = []
    for action, body in LOCKED:
        st, r = call(action, body, tok)
        if st != 403 or r.get("success"):
            bad.append((action, st))
    check(label, not bad, bad)
locked_check("a demo Finance Officer is refused on Roles, Staff, the 2FA rule, payouts and the Danger zone", dtok)

# ---- ... even after the role is edited to EVERYTHING and the account got a fresh sign-in ----
st, r = call("admin_update_role_permissions", {"role_name": "Finance Officer", "capabilities": ["*"]}, boss)
check("the Super Admin edits the Finance Officer role to everything", st == 200, (st, r))
st, r, dtok2 = login(fo["phone"], fo["password"])
locked_check("a demo account is STILL refused on all of them after its role was edited to everything", dtok2)
st, r = call("admin_get_my_capabilities", {}, dtok2)
check("the edited demo role never carries owner.only or *", not [c for c in (r.get("data") or {}).get("capabilities", []) if c in ("owner.only", "*", "system.reset")], r)
call("admin_update_role_permissions", {"role_name": "Finance Officer", "capabilities": ["finance.view", "finance.manage", "orders.view", "rides.view", "analytics.view"]}, boss)

# ---- the audit log carries the DEMO flag ----
rows = q("SELECT actor_name, actor_demo, action FROM staff_audit_log WHERE actor_demo = 1")
check("demo accounts are in the audit log with the DEMO flag", len(rows) > 0 and all(x[0] == "Demo - Finance Officer" for x in rows), rows[:3])
st, r = call("admin_staff_overview", {}, boss)
check("the overview audit list shows actor_demo", any(str(a.get("actor_demo")) == "1" for a in (r.get("data") or {}).get("audit", [])), "")

# ---- System health is RED while the Test period is ON ----
st, r = call("admin_system_health", {}, boss)
items = r.get("data") if isinstance(r.get("data"), list) else (r.get("data") or {}).get("checks", [])
row = [x for x in items if x.get("name") == "Test period (demo accounts)"]
check("System health shows a RED Test period row while it is ON", row and row[0]["status"] == "bad", (row, str(r)[:200]))

# ---- OFF ends open sessions at once ----
st, r = call("admin_get_my_capabilities", {}, dtok2)
check("(before) the demo session works", st == 200, (st, r))
st, r = call("admin_staff_test_period_set", {"on": False}, boss)
check("the Super Admin switches the Test period OFF", st == 200 and r["data"]["test_period"] is False, (st, r))
st, r = call("admin_get_my_capabilities", {}, dtok2)
check("OFF: the open demo session ends AT ONCE", st == 401, (st, r))
st, r, tok = login(fo["phone"], fo["password"])
check("OFF: signing in again is refused", st == 403 and not tok, (st, r))
st, r = call("admin_system_health", {}, boss)
items = r.get("data") if isinstance(r.get("data"), list) else (r.get("data") or {}).get("checks", [])
row = [x for x in items if x.get("name") == "Test period (demo accounts)"]
check("OFF: the health row is no longer red", row and row[0]["status"] != "bad", row)

# ---- reset a demo password ----
st, r = call("admin_staff_test_period_set", {"on": True}, boss)
uid = int(q("SELECT id FROM users WHERE name='Demo - Finance Officer'")[0][0])
st, r = call("admin_staff_demo_reset_password", {"user_id": uid}, boss)
newpw = (r.get("data") or {}).get("password", "")
check("a reset gives a new strong password", st == 200 and len(newpw) >= 16 and newpw != fo["password"], (st, r))
st, r, tok = login(fo["phone"], fo["password"])
check("the old password stops working", st == 401, (st, r))
st, r, tok = login(fo["phone"], newpw)
check("the new password works", st == 200 and bool(tok), (st, r))

# ---- Super Admin accounts cannot be suspended / removed through the staff page ----
etel_test_db.run_sql("INSERT INTO staff_members (user_id, kind, role_name, status) VALUES (1, 'real', 'Owner', 'active')")
st, r = call("admin_staff_set_status", {"user_id": 1, "status": "suspended"}, boss)
check("a Super Admin cannot be suspended", st == 403, (st, r))
st, r = call("admin_staff_remove", {"user_id": 1, "confirm": True}, boss)
check("a Super Admin cannot be removed", st == 403, (st, r))
st, r = call("admin_staff_set_role", {"user_id": 1, "role_name": "Finance Officer"}, boss)
check("a Super Admin cannot be lowered", st == 403, (st, r))
etel_test_db.run_sql("DELETE FROM staff_members WHERE user_id = 1")

# ---- End test ----
st, r = call("admin_staff_demo_end", {}, boss)
check("End test without the confirmation words is refused", st == 400, (st, r))
st, r = call("admin_staff_demo_end", {"confirm": "END TEST"}, boss)
check("End test removes all demo accounts", st == 200 and (r.get("data") or {}).get("removed") == 15, (st, r))
check("no demo user is left", q("SELECT COUNT(*) FROM users WHERE name LIKE 'Demo - %'") == [["0"]] and q("SELECT COUNT(*) FROM staff_members WHERE kind='demo'") == [["0"]], "")
check("the Test period is OFF after End test", q("SELECT rule_value FROM pricing_rules WHERE rule_key='demo_test_period'")[0][0].startswith("0"), "")
st, r, tok = login(fo["phone"], newpw)
check("a removed demo account cannot sign in", not tok, (st, r))

# ---- clean up ----
etel_test_db.run_sql("DELETE FROM users WHERE phone IN ('0911000771','0911000772')")
etel_test_db.run_sql("DELETE FROM role_permissions WHERE role_name = 'Smoke Owner Only'")
etel_test_db.run_sql("DELETE FROM login_attempts")

print("\n%d failed" % len(fails) if fails else "\nall passed")
sys.exit(1 if fails else 0)
