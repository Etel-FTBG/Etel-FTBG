# NOTE: phone prefixes 926 and 927 belong to this test (see business_logic_smoke.py for the convention).
"""Driver top-up ways: the admin switches ways on or off and writes the office text; the driver sees ONLY the ways that are on (and usable);
cash requests land PENDING and never move the balance; a Chapa top-up is credited once, only for the exact amount Chapa confirms.
Needs: php -S 127.0.0.1:8765 -t . and a throwaway test database. Skips cleanly without a database."""
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

API_URL = os.environ.get("ETEL_API_URL", "http://127.0.0.1:8765/api/boot.php")
TAIL = str(int(time.time()))[-6:]
FAIL = []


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


def check(name, cond, detail=""):
    print(("  PASS  " if cond else "  FAIL  ") + name + ("" if cond else "  -> " + str(detail)))
    if not cond:
        FAIL.append(name)


def d(res):
    return res.get("data") or {}


def reg(phone, role, name):
    _, r = call("register", {"name": name, "phone": phone, "password": "test1234", "role": role})
    x = d(r)
    return x.get("token"), x.get("user_id")


def q1(sql):
    ok, out, err = etel_test_db.query_text(sql)
    return out.strip() if ok else None


def keys(token):
    st, r = call("driver_topup_ways", {}, token)
    return st, [w["key"] for w in d(r).get("ways", [])], d(r).get("ways", [])


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)
_, r = call("login", {"phone": "0900000000", "password": "admin1234"})
admin = d(r).get("token")
if not admin:
    print("SKIP: no seeded admin")
    sys.exit(0)
etel_test_db.run_sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%' OR identifier LIKE 'drv_topup%'")
dt, did = reg("+251926" + TAIL, "courier", "Topup Driver")
ct, cid = reg("+251927" + TAIL, "customer", "Topup Customer")
call("ride_status", {}, dt)  # makes the lazy ride tables
etel_test_db.onboard_driver(did)
etel_test_db.run_sql("DELETE FROM driver_topup_ways")
etel_test_db.run_sql("DELETE FROM driver_etel_money_topups WHERE user_id=%d" % int(did))

print("who may see and change the list")
st, _ = call("admin_topup_ways_get", {}, dt)
check("a driver cannot read the admin list", st == 403, st)
st, _ = call("admin_topup_ways_save", {"ways": {"cash": {"enabled": 1, "details": "x"}}}, dt)
check("a driver cannot save the admin list", st == 403, st)
st, _ = call("driver_topup_ways", {}, ct)
check("a customer gets no top-up list", st == 403, st)

print("defaults: nothing changes for drivers until the admin acts")
st, ks, _ = keys(dt)
check("Etel Pay is on by default", st == 200 and "etelpay" in ks, ks)
check("Chapa is off by default", "chapa" not in ks, ks)
check("cash is off by default", "cash" not in ks, ks)
st, r = call("admin_topup_ways_get", {}, admin)
rows = {w["key"]: w for w in d(r).get("ways", [])}
check("admin sees the four ways", sorted(rows) == ["bank", "cash", "chapa", "etelpay"], list(rows))
check("admin is told why Chapa cannot show yet", rows.get("chapa", {}).get("blocked", "") != "", rows.get("chapa"))

print("admin controls what the driver sees")
st, r = call("admin_topup_ways_save", {"ways": {"cash": {"enabled": 1, "details": ""}}}, admin)
check("save works", st == 200 and d(r).get("saved") == 1, r)
st, ks, _ = keys(dt)
check("cash with no office text stays hidden", "cash" not in ks, ks)
call("admin_topup_ways_save", {"ways": {"cash": {"enabled": 1, "details": "Etel office, Piassa. Phone 0911000000"}}}, admin)
st, ks, ways = keys(dt)
check("cash with office text shows", "cash" in ks, ks)
check("the driver gets the office text", any(w["key"] == "cash" and "Piassa" in w.get("details", "") for w in ways), ways)
call("admin_topup_ways_save", {"ways": {"etelpay": {"enabled": 0, "details": ""}}}, admin)
st, ks, _ = keys(dt)
check("Etel Pay off hides it", "etelpay" not in ks, ks)
call("admin_topup_ways_save", {"ways": {"chapa": {"enabled": 1, "details": ""}}}, admin)
st, ks, _ = keys(dt)
check("Chapa on but no Chapa key stays hidden", "chapa" not in ks, ks)
st, r = call("driver_topup_chapa_init", {"amount": 100}, dt)
check("Chapa checkout is refused without a key", st == 503, (st, r))
st, r = call("admin_topup_ways_save", {"ways": {"bank": {"enabled": 1, "details": "y" * 600}}}, admin)
check("a too-long text is refused", st == 400, st)

print("cash request")
bal0 = q1("SELECT etel_money_balance FROM ride_drivers WHERE user_id=%d" % int(did))
st, r = call("driver_topup_cash_request", {"amount": 250, "note": "tomorrow"}, dt)
check("cash request saved as pending", st == 200 and d(r).get("status") == "pending", (st, r))
row = q1("SELECT CONCAT(source,'|',status,'|',amount) FROM driver_etel_money_topups WHERE user_id=%d ORDER BY id DESC LIMIT 1" % int(did))
check("the row is cash_agent / pending / 250", row == "cash_agent|pending|250.00", row)
check("the balance did not move", q1("SELECT etel_money_balance FROM ride_drivers WHERE user_id=%d" % int(did)) == bal0, bal0)
st, _ = call("driver_topup_cash_request", {"amount": 0}, dt)
check("a zero amount is refused", st == 400 or st == 422, st)
call("driver_topup_cash_request", {"amount": 10}, dt)
call("driver_topup_cash_request", {"amount": 11}, dt)
st, _ = call("driver_topup_cash_request", {"amount": 12}, dt)
check("a fourth waiting request is refused", st == 429, st)
call("admin_topup_ways_save", {"ways": {"cash": {"enabled": 0, "details": "Etel office"}}}, admin)
etel_test_db.run_sql("DELETE FROM driver_etel_money_topups WHERE user_id=%d AND status='pending'" % int(did))
st, _ = call("driver_topup_cash_request", {"amount": 50}, dt)
check("cash request is refused when the admin turned cash off", st == 503, st)
call("login", {"phone": "0900000000", "password": "admin1234"})
st, r = call("admin_get_pending_etel_topups", {}, admin)
check("pending list still works for the admin", st == 200, st)

print("Chapa settle (Chapa answers faked: the real check needs the live Chapa)")
PHP = r"""<?php
define('APP_VER', 'chapa-test');
function chapa_verify($ref) { global $FAKE; return $FAKE; }
require $argv[1] . '/chapa_bridge.php';
function etel_env($k, $c, $d = '') { return $d; }
$pdo = new PDO('mysql:host=' . $argv[2] . ';dbname=' . $argv[3] . ';charset=utf8mb4', $argv[4], $argv[5], array(PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC));
$ref = $argv[6]; $FAKE = array('status' => 'success', 'amount' => (float)$argv[7], 'currency' => 'ETB');
echo chapa_settle($pdo, $ref), "\n";
"""
cfg = etel_test_db._cfg()
tmp = tempfile.NamedTemporaryFile("w", suffix=".php", delete=False)
tmp.write(PHP)
tmp.close()
api = os.path.join(HERE, "..", "api")


def settle(ref, paid):
    p = subprocess.run(["php", tmp.name, api, cfg["host"], cfg["name"], cfg["user"], cfg["pass"], ref, str(paid)], capture_output=True, text=True, timeout=60)
    return (p.stdout.strip().splitlines() or [p.stderr.strip()[:200]])[-1]


etel_test_db.run_sql("CREATE TABLE IF NOT EXISTS chapa_payments (id INT UNSIGNED NOT NULL AUTO_INCREMENT, tx_ref VARCHAR(60) NOT NULL, kind VARCHAR(10) NOT NULL, target_id INT UNSIGNED NOT NULL, user_id INT UNSIGNED NOT NULL, amount DECIMAL(12,2) NOT NULL, status VARCHAR(12) NOT NULL DEFAULT 'pending', created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, completed_at DATETIME NULL, PRIMARY KEY (id), UNIQUE KEY uk_tx_ref (tx_ref)) ENGINE=InnoDB")
etel_test_db.run_sql("ALTER TABLE ride_drivers ADD COLUMN IF NOT EXISTS etel_money_balance DECIMAL(12,2) DEFAULT 0")   # a fresh database gets it on the first money move
etel_test_db.run_sql("UPDATE ride_drivers SET etel_money_balance=0 WHERE user_id=%d" % int(did))
bad, good = "EDU-%d-BAD%s" % (int(did), TAIL), "EDU-%d-OK%s" % (int(did), TAIL)
for ref in (bad, good):
    etel_test_db.run_sql("INSERT INTO chapa_payments (tx_ref, kind, target_id, user_id, amount) VALUES ('%s','topup',%d,%d,150)" % (ref, int(did), int(did)))
check("a wrong amount from Chapa is refused", settle(bad, 100) == "failed", settle(bad, 100))
check("a refused payment adds nothing", q1("SELECT etel_money_balance FROM ride_drivers WHERE user_id=%d" % int(did)) == "0.00")
check("the right amount is credited", settle(good, 150) == "completed")
check("the balance is now 150", q1("SELECT etel_money_balance FROM ride_drivers WHERE user_id=%d" % int(did)) == "150.00", q1("SELECT etel_money_balance FROM ride_drivers WHERE user_id=%d" % int(did)))
check("running it again does not credit twice", settle(good, 150) == "already")
check("still 150 after the second run", q1("SELECT etel_money_balance FROM ride_drivers WHERE user_id=%d" % int(did)) == "150.00")
check("one approved chapa row", q1("SELECT CONCAT(source,'|',status) FROM driver_etel_money_topups WHERE tx_ref='%s'" % good) == "chapa|approved")
os.unlink(tmp.name)
etel_test_db.run_sql("DELETE FROM driver_topup_ways")

print()
print("FAILED: " + ", ".join(FAIL) if FAIL else "ALL PASSED")
sys.exit(1 if FAIL else 0)
