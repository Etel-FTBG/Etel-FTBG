"""
Driving licence end date, through the real server (the 4th driver document): the driver sees it as not added, sends an end date and a photo, it waits for review,
staff approve it and it becomes the live date (shown to staff and to the traffic check), a rejected one changes nothing, a made-up document name is refused,
a bad date is refused, and the reminders and the "cannot go online" switch name the licence. Everything is put back at the end.

Needs the running API (php -S ... -t .) and a throwaway test database. Skips cleanly without a database.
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


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("driving licence document")
st, r = call("login", {"phone": "0900000000", "password": "admin1234"})
admin = (r.get("data") or {}).get("token")
st, r = call("login", {"phone": "+251911000002", "password": "etel1234"})
drv = (r.get("data") or {}).get("token")
st, r = call("login", {"phone": "+251911000001", "password": "etel1234"})
cust = (r.get("data") or {}).get("token")
if not (admin and drv and cust):
    check("demo accounts can sign in", False, (bool(admin), bool(drv), bool(cust)))
    sys.exit(1)
UID = 3
check("the demo courier can be made a ride driver", etel_test_db.onboard_driver(UID))
etel_test_db.run_sql("DELETE FROM driver_compliance_requests WHERE driver_user_id = %d" % UID)
st, r = call("driver_get_compliance_status", {}, drv)   # creates the columns on first use
etel_test_db.run_sql("UPDATE ride_drivers SET driving_licence_expiry_date = NULL, driving_licence_receipt_url = '' WHERE user_id = %d" % UID)

st, r = call("driver_get_compliance_status", {}, drv)
docs = (r.get("data") or {}).get("documents") or {}
check("the driver's documents list has FOUR entries, the driving licence is the 4th", st == 200 and sorted(docs.keys()) == ["driving_licence", "insurance", "road_fund", "technical_inspection"], sorted(docs.keys()))
check("the licence is 'unknown' (no end date yet) and has no review waiting", docs.get("driving_licence", {}).get("status") == "unknown" and docs["driving_licence"].get("pending") is None, docs.get("driving_licence"))

cols = etel_test_db.query_text("SHOW COLUMNS FROM driver_compliance_requests LIKE 'doc_type'")[1]
check("the review queue takes any document name (text column, not the old 3-name list)", "enum" not in cols.lower(), cols)

st, r = call("driver_submit_compliance_document", {"doc_type": "passport", "expiry_date": "2031-01-01", "receipt_url": "/uploads/x.png"}, drv)
check("an unknown document name is refused", st >= 400 and r.get("success") is not True, (st, r))
st, r = call("driver_submit_compliance_document", {"doc_type": "driving_licence", "expiry_date": "31/12/2031", "receipt_url": "/uploads/x.png"}, drv)
check("a bad date is refused", st >= 400 and r.get("success") is not True, (st, r))
st, r = call("driver_submit_compliance_document", {"doc_type": "driving_licence", "expiry_date": "2031-12-31", "receipt_url": ""}, drv)
check("no photo is refused", st >= 400 and r.get("success") is not True, (st, r))
st, r = call("driver_submit_compliance_document", {"doc_type": "driving_licence", "expiry_date": "2031-12-31", "receipt_url": "/uploads/driver_documents/doc_lic.png"}, cust)
check("a customer cannot send it (only a driver can)", st == 403 and r.get("success") is not True, (st, r))

st, r = call("driver_submit_compliance_document", {"doc_type": "driving_licence", "expiry_date": "2031-12-31", "receipt_url": "/uploads/driver_documents/doc_lic.png"}, drv)
check("the driver sends the licence end date and a photo", st == 200 and r.get("success") is True, (st, r))
st, r = call("driver_submit_compliance_document", {"doc_type": "driving_licence", "expiry_date": "2032-01-01", "receipt_url": "/uploads/driver_documents/doc_lic2.png"}, drv)
check("a second one while the first waits is refused", st >= 400 and r.get("success") is not True, (st, r))
st, r = call("driver_get_compliance_status", {}, drv)
lic = ((r.get("data") or {}).get("documents") or {}).get("driving_licence") or {}
check("it shows as waiting for review, the live date is still empty", (lic.get("pending") or {}).get("requested_expiry_date") == "2031-12-31" and lic.get("status") == "unknown", lic)

st, r = call("admin_get_pending_compliance_requests", {}, admin)
reqs = [x for x in (r.get("data") or {}).get("requests", []) if x.get("driver_user_id") == UID and x.get("doc_type") == "driving_licence"]
check("staff see it in the review list with the document name 'driving_licence'", st == 200 and len(reqs) == 1 and reqs[0]["requested_expiry_date"] == "2031-12-31", (st, r))
rid = reqs[0]["id"] if reqs else 0
st, r = call("admin_reject_compliance_document", {"request_id": rid, "reason": "Photo is blurred"}, admin)
check("staff reject it", st == 200 and r.get("success") is True, (st, r))
v = etel_test_db.query_text("SELECT IFNULL(driving_licence_expiry_date,'none') FROM ride_drivers WHERE user_id = %d" % UID)[1].strip()
check("a rejected licence changes nothing", v == "none", v)

st, r = call("driver_submit_compliance_document", {"doc_type": "driving_licence", "expiry_date": "2031-12-31", "receipt_url": "/uploads/driver_documents/doc_lic3.png"}, drv)
check("after a rejection the driver can send it again", st == 200 and r.get("success") is True, (st, r))
st, r = call("admin_get_pending_compliance_requests", {}, admin)
reqs = [x for x in (r.get("data") or {}).get("requests", []) if x.get("driver_user_id") == UID and x.get("doc_type") == "driving_licence"]
rid = reqs[0]["id"] if reqs else 0
st, r = call("admin_approve_compliance_document", {"request_id": rid}, cust)
check("a customer cannot approve", st in (401, 403) or r.get("success") is not True, (st, r))
st, r = call("admin_approve_compliance_document", {"request_id": rid}, admin)
check("staff approve it", st == 200 and r.get("success") is True, (st, r))
st, r = call("driver_get_compliance_status", {}, drv)
lic = ((r.get("data") or {}).get("documents") or {}).get("driving_licence") or {}
check("now the licence is valid with the approved end date and photo", lic.get("status") == "valid" and lic.get("expiry_date") == "2031-12-31" and "doc_lic3.png" in lic.get("receipt_url", "") and lic.get("pending") is None, lic)

st, r = call("admin_list_driver_compliance", {}, admin)
row = [x for x in (r.get("data") or {}).get("drivers", []) if x.get("user_id") == UID]
check("the admin list carries the driving licence end date", st == 200 and len(row) == 1 and row[0].get("driving_licence_expiry_date") == "2031-12-31", row)
st, r = call("admin_update_driver_compliance", {"user_id": UID, "driving_licence_expiry_date": "2024-01-31"}, admin)
check("staff can also type the licence end date by hand", st == 200 and r.get("success") is True, (st, r))
v = etel_test_db.query_text("SELECT driving_licence_expiry_date FROM ride_drivers WHERE user_id = %d" % UID)[1].strip()
check("... and it is saved", v == "2024-01-31", v)

# the trust list names the licence when it has run out
st, r = call("admin_driver_trust", {}, admin)
d = (r.get("data") or {}).get("documents") or {}
mine = [x for x in d.get("drivers", []) if x.get("user_id") == UID]
check("Driver trust lists the driver with the expired DRIVING LICENCE", st == 200 and len(mine) == 1 and "driving_licence" in (mine[0].get("docs") or {}) and mine[0]["docs"]["driving_licence"].get("state") == "expired", mine)
st, r = call("admin_hub_settings_save", {"settings": {"trust_block_expired_docs": "1"}}, admin)
st, r = call("driver_go_online", {"lat": 7.06, "lng": 38.47}, drv)
check("with the owner's switch ON an expired licence stops the driver going online, and says so", st == 403 and "driving licence" in (r.get("message") or "") and r.get("code") == "docs_expired", (st, r))
call("admin_hub_settings_save", {"settings": {"trust_block_expired_docs": "0"}}, admin)
etel_test_db.run_sql("UPDATE ride_drivers SET driving_licence_expiry_date = DATE_ADD(DATE(UTC_TIMESTAMP() + INTERVAL 3 HOUR), INTERVAL 400 DAY) WHERE user_id = %d" % UID)
st, r = call("driver_go_online", {"lat": 7.06, "lng": 38.47}, drv)
check("a renewed licence lets the driver go online again (switch off)", st == 200 and r.get("success") is True, (st, r))
call("driver_go_offline", {}, drv)

# put everything back
etel_test_db.run_sql("UPDATE ride_drivers SET driving_licence_expiry_date = NULL, driving_licence_receipt_url = '' WHERE user_id = %d" % UID)
etel_test_db.run_sql("DELETE FROM driver_compliance_requests WHERE driver_user_id = %d" % UID)
etel_test_db.run_sql("DELETE FROM app_hub_settings WHERE setting_key = 'trust_block_expired_docs'")
print("")
print("%d failed" % len(fails) if fails else "all passed")
sys.exit(1 if fails else 0)
