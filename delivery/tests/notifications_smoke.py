"""
Notification centre, through the real server (php -S ... -t . and a throwaway test database).

  - nobody signed in and a customer are refused
  - each staff member sees ONLY the sources their role may see (a Finance Officer gets no SOS, no ticket, no ride issue)
  - read marks are PER STAFF MEMBER: one person reading something does not hide it from another
  - "mark all read" with a tab only touches that tab; the counts (unread, unread critical) follow
  - an open SOS is critical and is listed FIRST; once it is solved it is gone
  - a mark with a bad key writes nothing
Uses the seeded demo admin (0900000000, an unrestricted account). Skips cleanly without a database.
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


def feed(tok):
    st, r = call("admin_notifications", {}, tok)
    d = r.get("data") or {}
    return st, d


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("notification centre")
etel_test_db.run_sql("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('require_admin_2fa', 0, 'CI') ON DUPLICATE KEY UPDATE rule_value = 0")
etel_test_db.run_sql("DELETE FROM login_attempts")
boss = login("0900000000", "admin1234")
if not boss:
    check("the seeded admin can sign in", False)
    sys.exit(1)
cust = login("+251911000001", "etel1234")
# make sure the tables the admin pages create on first use are there
call("admin_get_sos_alerts", {}, boss)
call("admin_get_order_issues", {}, boss)
call("admin_get_ride_issues", {}, boss)

etel_test_db.run_sql("DELETE FROM users WHERE phone IN ('0911000781','0911000782','0911000783')")
etel_test_db.run_sql("DELETE FROM role_permissions WHERE role_name LIKE 'Smoke Notif%'")
etel_test_db.run_sql("INSERT INTO role_permissions (role_name, capabilities) VALUES "
                     "('Smoke Notif Finance', '[\"finance.view\",\"orders.view\"]'),"
                     "('Smoke Notif Safety', '[\"sos.view\",\"rides.view\"]'),"
                     "('Smoke Notif Both', '[\"sos.view\",\"rides.view\",\"orders.view\",\"support.view\"]')")
for ph, nm, role in (("0911000781", "Smoke Notif Finance", "Smoke Notif Finance"), ("0911000782", "Smoke Notif Safety", "Smoke Notif Safety"), ("0911000783", "Smoke Notif Both", "Smoke Notif Both")):
    st, r = call("admin_create_user", {"phone": ph, "password": "Smoke-pass-" + ph[-3:], "role": "admin", "name": nm}, boss)
    check("test staff %s made" % nm, st == 200, (st, r))
    etel_test_db.run_sql("UPDATE users SET staff_role='%s', is_etelgroup_managed=1 WHERE phone='%s'" % (role, ph))
fin = login("0911000781", "Smoke-pass-781")
saf = login("0911000782", "Smoke-pass-782")
both = login("0911000783", "Smoke-pass-783")
check("test staff can sign in", bool(fin and saf and both), (bool(fin), bool(saf), bool(both)))

# ---- fixtures: one of every source ----
uid = q("SELECT id FROM users WHERE phone='+251911000001' LIMIT 1")[0][0]
etel_test_db.run_sql("DELETE FROM sos_alerts WHERE message LIKE 'smoke-notif%'; DELETE FROM ride_issues WHERE details LIKE 'smoke-notif%'; "
                     "DELETE FROM order_issues WHERE details LIKE 'smoke-notif%'; DELETE FROM sup_tickets WHERE subject LIKE 'smoke-notif%'; "
                     "DELETE FROM client_errors WHERE message LIKE 'smoke-notif%'; DELETE FROM admin_notif_reads;")
etel_test_db.run_sql("INSERT INTO sos_alerts (reporter_id, role, message, status) VALUES (%s, 'rider', 'smoke-notif sos', 'open')" % uid)
etel_test_db.run_sql("INSERT INTO ride_issues (reporter_id, category, details, status) VALUES (%s, 'late', 'smoke-notif ride', 'open')" % uid)
etel_test_db.run_sql("INSERT INTO order_issues (reporter_id, category, details, status) VALUES (%s, 'missing', 'smoke-notif order', 'open')" % uid)
etel_test_db.run_sql("INSERT INTO sup_tickets (ref, user_id, subject, status, priority, staff_unread, created_at, updated_at) VALUES ('SMK1', %s, 'smoke-notif ticket', 'open', 'normal', 1, NOW(), NOW())" % uid)
etel_test_db.run_sql("INSERT INTO client_errors (id, app, kind, page, message, hits) VALUES (MD5('smoke-notif'), 'ride', 'error', 'x', 'smoke-notif crash', 3)")

st, r = call("admin_notifications", {}, None)
check("nobody signed in is refused", st == 401 and not r.get("success"), (st, r))
st, r = call("admin_notifications", {}, cust)
check("a customer is refused", st == 403, (st, r))
st, r = call("admin_notifications_mark", {"all": 1}, cust)
check("a customer cannot mark either", st == 403, (st, r))


def mine(d):
    return [i for i in d.get("items", []) if "smoke-notif" in (i.get("detail", "") + i.get("title", ""))
            or i["key"].startswith(("sos:", "rideissue:", "orderissue:", "ticket:", "clienterr:"))]


st, d = feed(boss)
check("the Super Admin sees all five sources", st == 200 and {"safety", "rides", "deliveries", "support", "system"} <= set(i["tab"] for i in d["items"]), (st, [i["tab"] for i in d.get("items", [])]))
check("the open SOS is critical and is FIRST", d["items"][0]["tab"] == "safety" and d["items"][0]["severity"] == "critical", d["items"][:1])
check("counts: unread critical is at least 1", d["counts"]["unread_critical"] >= 1 and d["counts"]["unread"] >= 5, d["counts"])

# ---- each role sees only its own sources ----
st, d = feed(fin)
tabs = set(i["tab"] for i in d["items"])
check("Finance Officer: no SOS, no ride issue, no ticket, no app error", st == 200 and not (tabs & {"safety", "support", "system"}) and not any(i["key"].startswith(("sos:", "rideissue:", "ticket:", "clienterr:")) for i in d["items"]), (st, sorted(tabs)))
check("Finance Officer: sees the order issue (orders.view)", any(i["key"].startswith("orderissue:") for i in d["items"]), [i["key"] for i in d["items"]])
check("Finance Officer: the SOS words are nowhere in the answer", "smoke-notif sos" not in json.dumps(d), "leak")
st, d = feed(saf)
keys = [i["key"] for i in d["items"]]
check("Safety role: sees SOS and ride issue, not order issue or ticket", any(k.startswith("sos:") for k in keys) and any(k.startswith("rideissue:") for k in keys)
      and not any(k.startswith(("orderissue:", "ticket:")) for k in keys), keys)
st, d = feed(both)
keys = [i["key"] for i in d["items"]]
check("a role with all four sees SOS, ride, order and ticket", all(any(k.startswith(p) for k in keys) for p in ("sos:", "rideissue:", "orderissue:", "ticket:")), keys)

# ---- read marks are PER PERSON ----
st, d = feed(both)
sos_key = [i["key"] for i in d["items"] if i["key"].startswith("sos:")][0]
c0 = d["counts"]["unread"]
st, r = call("admin_notifications_mark", {"keys": [sos_key]}, both)
check("marking one item read works", st == 200 and r["data"]["marked"] == 1, (st, r))
check("... the caller's unread count went down by one", r["data"]["counts"]["unread"] == c0 - 1 and r["data"]["counts"]["unread_critical"] == d["counts"]["unread_critical"] - 1, r["data"]["counts"])
st, d2 = feed(both)
check("... the item shows read for the caller", [i for i in d2["items"] if i["key"] == sos_key][0]["read"] == 1)
st, d3 = feed(saf)
check("... but it is STILL unread for another staff member", [i for i in d3["items"] if i["key"] == sos_key][0]["read"] == 0)
st, d4 = feed(boss)
check("... and still unread for the Super Admin", [i for i in d4["items"] if i["key"] == sos_key][0]["read"] == 0)
check("a read critical item stays on top until it is solved", d2["items"][0]["key"] == sos_key, d2["items"][0])

# ---- mark all, by tab ----
st, r = call("admin_notifications_mark", {"all": 1, "tab": "support"}, both)
st, d5 = feed(both)
check("mark all (tab Support) reads only the support items", all(i["read"] == 1 for i in d5["items"] if i["tab"] == "support") and any(i["read"] == 0 for i in d5["items"] if i["tab"] in ("rides", "deliveries")), [(i["tab"], i["read"]) for i in d5["items"]])
st, r = call("admin_notifications_mark", {"all": 1}, both)
check("mark all reads everything this person sees", r["data"]["counts"]["unread"] == 0 and r["data"]["counts"]["unread_critical"] == 0, r["data"]["counts"])
st, d6 = feed(saf)
check("... and it did not touch another staff member", d6["counts"]["unread"] >= 1, d6["counts"])

# ---- bad input writes nothing ----
before = q("SELECT COUNT(*) FROM admin_notif_reads")[0][0]
st, r = call("admin_notifications_mark", {"keys": ["a b; DROP TABLE users", "x" * 200, ""]}, saf)
check("bad keys are ignored", st == 200 and r["data"]["marked"] == 0 and q("SELECT COUNT(*) FROM admin_notif_reads")[0][0] == before, (st, r))
st, r = call("admin_notifications_mark", {}, saf)
check("a mark with nothing to mark is a 400", st == 400, (st, r))

# ---- new requests (they ring on the Admin page) ----
etel_test_db.run_sql("DELETE FROM orders WHERE order_code='SMKNEW1'; DELETE FROM rides WHERE pickup_address='smoke-notif from'; DELETE FROM fa_agents WHERE venue_name='smoke-notif venue'")
etel_test_db.run_sql("INSERT INTO orders (order_code, customer_id, from_zone, to_zone, status, fare_total, placed_at) VALUES ('SMKNEW1', %s, 'a', 'b', 'pending', 240, NOW())" % uid)
etel_test_db.run_sql("INSERT INTO rides (passenger_id, status, pickup_address, dropoff_address, created_at) VALUES (%s, 'searching', 'smoke-notif from', 'x', DATE_ADD(UTC_TIMESTAMP(), INTERVAL 3 HOUR))" % uid)
etel_test_db.run_sql("INSERT INTO fa_agents (user_id, full_name, venue_name, status, created_at) VALUES (999901, 'Smoke Agent', 'smoke-notif venue', 'pending', NOW())")
st, d8 = feed(boss)
kinds = set(i["key"].split(":")[0] for i in d8["items"])
check("a new order, ride request and agent application are listed", {"order", "ride", "agentapp"} <= kinds, sorted(kinds))
st, d9 = feed(saf)
k9 = set(i["key"].split(":")[0] for i in d9["items"])
check("Safety role (rides, no orders): sees the ride request, not the order or the agent", "ride" in k9 and not (k9 & {"order", "agentapp"}), sorted(k9))
etel_test_db.run_sql("DELETE FROM orders WHERE order_code='SMKNEW1'; DELETE FROM rides WHERE pickup_address='smoke-notif from'; DELETE FROM fa_agents WHERE venue_name='smoke-notif venue'")

# ---- phone alerts when Admin is closed ----
import glob, tempfile
def unthrottle():
    for f in glob.glob(os.path.join(tempfile.gettempdir(), "etel_admin_push_*")):
        os.remove(f)
    call("get_vapid_public_key", {})   # any request may run the check; it runs after the answer is sent
    import time
    time.sleep(1.5)
def sent(k):
    return q("SELECT COUNT(*) FROM admin_push_sent WHERE item_key LIKE '%s'" % k)[0][0]
etel_test_db.run_sql("DROP TABLE IF EXISTS admin_push_sent; DELETE FROM orders WHERE order_code IN ('SMKOLD1','SMKNEW2')")
st, r = call("admin_push_alerts", {"on": 1}, cust)
check("a customer cannot turn admin phone alerts on", st == 403, (st, r))
etel_test_db.run_sql("INSERT INTO orders (order_code, customer_id, from_zone, to_zone, status, fare_total, placed_at) VALUES ('SMKOLD1', %s, 'a', 'b', 'pending', 10, NOW())" % uid)
st, r = call("admin_push_alerts", {"on": 1}, boss)
check("the admin turns phone alerts on", st == 200 and (r.get("data") or {}).get("on") == 1, (st, r))
old = q("SELECT id FROM orders WHERE order_code='SMKOLD1'")[0][0]
check("what already waits is not pushed again", sent("order:" + old) == "1", sent("order:%"))
etel_test_db.run_sql("INSERT INTO orders (order_code, customer_id, from_zone, to_zone, status, fare_total, placed_at) VALUES ('SMKNEW2', %s, 'a', 'b', 'pending', 20, NOW())" % uid)
new = q("SELECT id FROM orders WHERE order_code='SMKNEW2'")[0][0]
check("not yet pushed", sent("order:" + new) == "0")
unthrottle()
check("a new order is picked up for the admin's phone", sent("order:" + new) == "1", q("SELECT * FROM admin_push_sent LIMIT 20"))
unthrottle()
check("... only once", sent("order:" + new) == "1")
check("a staff member who did not turn it on gets nothing", q("SELECT COUNT(DISTINCT user_id) FROM admin_push_sent")[0][0] == "1")
st, r = call("admin_push_alerts", {"on": 0}, boss)
check("turning it off forgets the choice", st == 200 and (r.get("data") or {}).get("on") == 0 and sent("%") == "0", (st, r))
r2 = subprocess.run(["php", "-r", 'require "api/webpush.php"; echo json_encode(etel_expo_messages("t", array("title"=>"a","body"=>"b","data"=>array("type"=>"admin_alert"))));'],
                    capture_output=True, text=True, cwd=os.path.join(HERE, ".."), timeout=30)
msg = json.loads(r2.stdout or "[]")
check("the ETEL app gets it on the loud channel, as one message", len(msg) == 1 and msg[0].get("channelId") == "ride_requests" and msg[0].get("ttl") == 600, r2.stdout + r2.stderr)
etel_test_db.run_sql("DELETE FROM orders WHERE order_code IN ('SMKOLD1','SMKNEW2')")

# ---- solved SOS leaves the list ----
etel_test_db.run_sql("UPDATE sos_alerts SET status='resolved', resolved_at=NOW() WHERE message='smoke-notif sos'")
st, d7 = feed(boss)
check("a solved SOS is gone from the list", not any(i["key"] == sos_key for i in d7["items"]), sos_key)

etel_test_db.run_sql("DELETE FROM sos_alerts WHERE message LIKE 'smoke-notif%'; DELETE FROM ride_issues WHERE details LIKE 'smoke-notif%'; "
                     "DELETE FROM order_issues WHERE details LIKE 'smoke-notif%'; DELETE FROM sup_tickets WHERE subject LIKE 'smoke-notif%'; "
                     "DELETE FROM client_errors WHERE message LIKE 'smoke-notif%'; DELETE FROM admin_notif_reads;")
print("")
if fails:
    print("%d FAILED:" % len(fails))
    for f in fails:
        print("  - " + f)
    sys.exit(1)
print("all passed")
