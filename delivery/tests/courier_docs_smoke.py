"""
ETEL Courier -- documents (courier_docs_get / courier_docs_save) and the admin "ask for changes", over the real API.

    php -S 127.0.0.1:8765 -t . > /tmp/etel-php.log 2>&1 &
    python3 tests/courier_docs_smoke.py

Throwaway database only.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

API_URL = os.environ.get("ETEL_API_URL", "http://127.0.0.1:8765/api/boot.php")
SUFFIX = str(int(time.time()))
PASS, FAIL = [], []
LAT, LNG = 7.0505, 38.49      # Hawassa
DLAT, DLNG = 7.09, 38.52


def rhu(x):
    """round half up, like PHP round() (Python rounds .5 to even; the fare moves with the time of day)"""
    return int(float(x) + 0.5)


def call(action, body=None, token=None):
    payload = dict(body or {}, action=action)
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(API_URL, data=json.dumps(payload).encode(), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as f:
            return f.status, json.loads(f.read().decode())
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode())
        except Exception:
            return e.code, {}


def check(name, cond, detail=""):
    (PASS if cond else FAIL).append(name)
    print(("  OK   " if cond else "  FAIL ") + name + ("" if cond else "  " + str(detail)))


def register(phone, role, name):
    s, r = call("register", {"name": name, "phone": phone, "password": "test1234", "role": role})
    d = r.get("data") or {}
    return d.get("token"), d.get("user_id")


def sql1(q):
    ok, out, _ = etel_test_db.query_text(q)
    return out.strip().split("\n")[-1] if ok and out.strip() else ""



import base64, uuid
PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==")


def upload(token, typ):
    b = uuid.uuid4().hex
    parts = ("--%s\r\nContent-Disposition: form-data; name=\"type\"\r\n\r\n%s\r\n--%s\r\nContent-Disposition: form-data; name=\"image\"; filename=\"a.png\"\r\nContent-Type: image/png\r\n\r\n" % (b, typ, b)).encode() + PNG + ("\r\n--%s--\r\n" % b).encode()
    req = urllib.request.Request(API_URL.replace("boot.php", "upload.php"), data=parts, headers={"Content-Type": "multipart/form-data; boundary=" + b, "Authorization": "Bearer " + token}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as f:
            j = json.loads(f.read().decode())
    except urllib.error.HTTPError as e:
        j = json.loads(e.read().decode() or "{}")
    return (j.get("data") or {}).get("url", "")


def d(r):
    return (r.get("data") or {})


def main():
    ok, why = etel_test_db.run_sql("SELECT 1")
    if not ok:
        print("SKIP: no test database (%s)" % why); return 0
    tail = SUFFIX[-6:]
    cu, cu_id = register("+251951%s" % tail, "courier", "Doc Courier")
    other, other_id = register("+251952%s" % tail, "courier", "Other Courier")
    cust, cust_id = register("+251953%s" % tail, "customer", "Some Customer")
    s, r = call("login", {"phone": "0900000000", "password": "admin1234"})
    adm = (r.get("data") or {}).get("token")
    if not (cu and other and cust and adm):
        print("SKIP: need couriers, a customer and the seeded admin"); return 0
    etel_test_db.run_sql("UPDATE couriers SET approval_status='pending', vehicle_type='motorcycle', plate_number='' WHERE user_id IN (%d,%d)" % (int(cu_id), int(other_id)))
    s, r = call("courier_docs_get", {}, cu)
    check("a new courier sees everything missing", r.get("success") is True and set(d(r).get("missing") or []) >= {"id", "selfie", "licence", "emergency", "plate", "vehicle_photos"}, r)
    s, r = call("courier_docs_get", {}, cust)
    check("a customer cannot use courier documents", s in (401, 403) or r.get("success") is False, (s, r))
    s, r = call("courier_docs_save", {}, cu)
    check("saving nothing is refused", r.get("success") is not True, (s, r))
    s, r = call("courier_docs_save", {"id_photo_url": "http://x/uploads/driver_documents/cid_1_1_abcdef12.jpg"}, cu)
    check("a made-up picture link is refused", r.get("success") is not True, (s, r))
    idp = upload(cu, "courier_id"); sel = upload(cu, "courier_selfie")
    check("uploads work for the courier", bool(idp) and bool(sel), (idp, sel))
    oth = upload(other, "courier_id")
    s, r = call("courier_docs_save", {"id_photo_url": oth}, cu)
    check("someone else's picture is refused", r.get("success") is not True, (s, r))
    s, r = call("courier_docs_save", {"id_type": "national_id", "id_number": "ET123456", "id_photo_url": idp, "selfie_url": sel, "plate_number": "1 sd 10181"}, cu)
    check("the courier saves ID, selfie and plate", r.get("success") is True and "id" not in d(r).get("missing", []) and "selfie" not in d(r).get("missing", []) and "plate" not in d(r).get("missing", []), r)
    s, r = call("courier_docs_get", {}, cu)
    check("what is saved shows up, with no picture links", d(r).get("text", {}).get("id_number") == "ET123456" and d(r).get("have", {}).get("selfie_url") is True and "http" not in json.dumps(d(r).get("have")), r)
    check("the plate is saved in capitals on the courier row", sql1("SELECT plate_number FROM couriers WHERE user_id=%d" % int(cu_id)) == "1 SD 10181")
    s, r = call("admin_courier_ask_changes", {"user_id": cu_id, "items": ["selfie"]}, cu)
    check("a courier cannot ask for changes", s in (401, 403) or r.get("success") is False, (s, r))
    s, r = call("admin_courier_ask_changes", {"user_id": cu_id, "items": []}, adm)
    check("asking with nothing ticked is refused", r.get("success") is not True, (s, r))
    s, r = call("admin_courier_ask_changes", {"user_id": 99999999, "items": ["selfie"]}, adm)
    check("an unknown courier is refused", s == 404, (s, r))
    s, r = call("admin_courier_ask_changes", {"user_id": cu_id, "items": ["selfie", "bogus", "id"], "note": "Selfie is blurry"}, adm)
    check("the admin asks for a selfie and the ID", r.get("success") is True and d(r).get("items") == ["selfie", "id"], r)
    s, r = call("courier_docs_get", {}, cu)
    check("the courier sees the request", (d(r).get("fix") or {}).get("status") == "open" and (d(r).get("fix") or {}).get("note") == "Selfie is blurry", r)
    s, r = call("courier_docs_get", {}, other)
    check("another courier does not see it", d(r).get("fix") is None, r)
    s, r = call("admin_courier_docs_status", {"user_id": cu_id}, adm)
    check("the admin sees what is missing and the request", "licence" in d(r).get("missing", []) and (d(r).get("fix") or {}).get("status") == "open", r)
    s, r = call("admin_courier_docs_status", {"user_id": cu_id}, cu)
    check("a courier cannot read the admin status", s in (401, 403) or r.get("success") is False, (s, r))
    sel2 = upload(cu, "courier_selfie")
    s, r = call("courier_docs_save", {"selfie_url": sel2}, cu)
    s, r = call("courier_docs_get", {}, cu)
    check("sending a fix marks the request resubmitted", (d(r).get("fix") or {}).get("status") == "resubmitted", r)
    s, r = call("admin_courier_set_approval", {"id": cu_id, "status": "approved"}, adm)
    s, r = call("courier_docs_get", {}, cu)
    check("approving closes the request", d(r).get("fix") is None and d(r).get("approval_status") == "approved", r)
    print("\n%d passed, %d failed" % (len(PASS), len(FAIL)))
    for f in FAIL:
        print("  FAILED:", f)
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
