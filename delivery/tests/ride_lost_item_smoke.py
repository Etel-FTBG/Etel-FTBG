# NOTE: phone prefixes 970 and 979 belong to this test (see business_logic_smoke.py for the convention).
"""Ride, Lost item (R10): the rider of a COMPLETED trip (not older than 7 days) tells the driver what was left; it is saved once per trip, the driver gets a trip
message, a stranger / a cancelled trip / an old trip / a bad kind / a long note are refused and create nothing; the receipt shows a tip under the total.
Usage: php -S 127.0.0.1:8765 -t . & python3 tests/ride_lost_item_smoke.py"""
import json
import sys
import time
import urllib.error
import urllib.request

import etel_test_db

API_URL = "http://127.0.0.1:8765/api/boot.php"
SUFFIX = str(int(time.time()))
N = int(SUFFIX[-6:])
FAIL = []


def call(action, body=None, token=None):
    body = dict(body or {}); body["action"] = action
    headers = {"Content-Type": "application/json"}
    if token: headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(API_URL, data=json.dumps(body).encode(), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=20) as f: return f.status, json.loads(f.read().decode())
    except urllib.error.HTTPError as e:
        try: return e.code, json.loads(e.read().decode())
        except Exception: return e.code, {"success": False}


def check(n, c, d=""):
    print(("  OK   " if c else "  FAIL ") + n + ("" if c else "  " + str(d)))
    if not c: FAIL.append(n)


def reg(phone, role, name):
    _, r = call("register", {"name": name, "phone": phone, "password": "testpass123", "role": role})
    d = r.get("data") or {}
    return d.get("token"), d.get("user_id")


etel_test_db.run_sql("DELETE FROM login_attempts WHERE identifier LIKE 'register:%' OR identifier LIKE 'lostitem:%'")
ra, raid = reg("+251970" + str(N).zfill(6), "customer", "Lost Rider A")
rb, rbid = reg("+251970" + str(N + 1).zfill(6), "customer", "Lost Rider B")
dr, drid = reg("+251979" + str(N).zfill(6), "courier", "Tesfaye Driver")
if not (raid and rbid and drid) or etel_test_db.query_sql("SELECT 1") is None:
    print("  SKIP: no test database here")
    sys.exit(0)
for sql in ("ALTER TABLE rides ADD COLUMN IF NOT EXISTS open_trip TINYINT(1) NOT NULL DEFAULT 0", "ALTER TABLE rides ADD COLUMN IF NOT EXISTS traveled_km DECIMAL(8,3) NOT NULL DEFAULT 0",
            "ALTER TABLE rides ADD COLUMN IF NOT EXISTS fare_breakdown_json TEXT NULL"):
    etel_test_db.run_sql(sql)
ins = ("INSERT INTO rides (passenger_id, driver_id, pickup_address, dropoff_address, status, fare_final, fare_paid, created_at, completed_at) "
       "VALUES (%d, %d, '%s', '%s', '%s', 100, 100, NOW() - INTERVAL %d DAY, NOW() - INTERVAL %d DAY)")
def mk(pid, did, status, days):
    etel_test_db.run_sql(ins % (pid, did, "Tecno Campus", "Haile Resort", status, days, days))
    r = etel_test_db.query_sql("SELECT MAX(id) FROM rides WHERE passenger_id=%d" % pid)
    return int(r[0][0]) if r and isinstance(r[0], (list, tuple)) else int(list(r[0].values())[0])
ride_ok = mk(raid, drid, "completed", 0)
ride_cancel = mk(raid, drid, "cancelled", 0)
ride_old = mk(raid, drid, "completed", 9)
ride_b = mk(rbid, drid, "completed", 0)

c, r = call("ride_lost_item", {"ride_id": ride_ok, "kind": "phone"})
check("no token is refused", c in (401, 403), (c, r))
c, r = call("ride_lost_item", {"ride_id": ride_ok, "kind": "gold"}, token=ra)
check("a made-up kind is refused", c == 400, (c, r))
c, r = call("ride_lost_item", {"ride_id": ride_ok, "kind": "phone", "note": "x" * 301}, token=ra)
check("a note over 300 letters is refused", c == 400, (c, r))
c, r = call("ride_lost_item", {"ride_id": ride_b, "kind": "phone"}, token=ra)
check("another rider's trip is not found", c == 404, (c, r))
c, r = call("ride_lost_item", {"ride_id": ride_cancel, "kind": "phone"}, token=ra)
check("a cancelled trip is refused", c == 409 and r.get("reason") == "not_completed", (c, r))
c, r = call("ride_lost_item", {"ride_id": ride_old, "kind": "phone"}, token=ra)
check("a trip older than 7 days is refused", c == 409 and r.get("reason") == "too_old", (c, r))
q = etel_test_db.query_sql("SELECT COUNT(*) FROM ride_lost_items WHERE rider_id=%d" % raid)
check("nothing was saved by the refusals (no table yet, or no row)", q is None or q[0][0] == "0", q)
c, r = call("ride_lost_item", {"ride_id": ride_ok, "kind": "phone", "note": "Black Samsung phone, on the back seat"}, token=ra)
d = r.get("data") or {}
check("a finished trip: sent, with the driver's first name", c == 200 and d.get("sent") is True and d.get("driver_first") == "Tesfaye", (c, r))
rows = etel_test_db.query_sql("SELECT sender_role, body FROM ride_messages WHERE ride_id=%d" % ride_ok) or []
check("the driver got one trip message from the rider with the item and the note", len(rows) == 1 and "Phone" in str(rows[0]) and "Black Samsung" in str(rows[0]), rows)
c, r = call("ride_lost_item", {"ride_id": ride_ok, "kind": "bag"}, token=ra)
check("a second report for the same trip is refused (already_sent)", c == 409 and r.get("reason") == "already_sent", (c, r))
check("still one message", len(etel_test_db.query_sql("SELECT id FROM ride_messages WHERE ride_id=%d" % ride_ok) or []) == 1)
c, r = call("get_ride_messages", {"ride_id": ride_ok}, token=dr)
check("the driver can read it in the trip chat", c == 200 and "Lost item" in json.dumps(r), (c, str(r)[:200]))

# the tip row in the receipt
c, r = call("ride_receipt", {"id": ride_ok}, token=ra)
check("receipt with no tip: tip is empty", c == 200 and (r.get("data") or {}).get("tip") is None, (c, r))
etel_test_db.run_sql("CREATE TABLE IF NOT EXISTS ride_tips (id INT AUTO_INCREMENT PRIMARY KEY, ride_id INT NOT NULL, rider_id INT NOT NULL, driver_id INT NOT NULL, amount DECIMAL(10,2) NOT NULL, bank_key VARCHAR(30) NULL, payment_ref VARCHAR(60) NOT NULL, note VARCHAR(255) NULL, status VARCHAR(10) NOT NULL DEFAULT 'pending', reviewed_by INT NULL, reviewed_at DATETIME NULL, review_note VARCHAR(255) NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, UNIQUE KEY uq_ride_tip_ride (ride_id), UNIQUE KEY uq_ride_tip_ref (payment_ref))")
etel_test_db.run_sql("INSERT INTO ride_tips (ride_id, rider_id, driver_id, amount, payment_ref, status) VALUES (%d,%d,%d,20,'LOSTREF%s','pending')" % (ride_ok, raid, drid, SUFFIX))
c, r = call("ride_receipt", {"id": ride_ok}, token=ra)
d = r.get("data") or {}
check("receipt with a waiting tip: tip 20 pending, total unchanged (100)", c == 200 and d.get("tip") == {"etb": 20.0, "status": "pending"} and d.get("total") == 100.0, (c, d))
etel_test_db.run_sql("UPDATE ride_tips SET status='approved' WHERE ride_id=%d" % ride_ok)
c, r = call("ride_receipt", {"id": ride_ok}, token=ra)
check("receipt with a confirmed tip: approved", (r.get("data") or {}).get("tip") == {"etb": 20.0, "status": "approved"}, r)
etel_test_db.run_sql("UPDATE ride_tips SET status='rejected' WHERE ride_id=%d" % ride_ok)
c, r = call("ride_receipt", {"id": ride_ok}, token=ra)
check("a rejected tip is not shown", (r.get("data") or {}).get("tip") is None, r)

print("")
if FAIL:
    print("FAILED: %d" % len(FAIL)); sys.exit(1)
print("ALL OK")
