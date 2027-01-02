"""
A shop can not register without an Etel-ID: sg_self_register is closed and makes nothing.

Needs the running API (php -S ... -t .) and a throwaway test database. Skips cleanly without a database.
"""
import json
import os
import random
import sys
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

API_URL = os.environ.get("ETEL_API_URL", "http://127.0.0.1:8765/api/boot.php")
TAIL = str(int(time.time()))[-6:]


def new_phone():
    """Random: other smokes build numbers from the clock and share this database."""
    return "09%08d" % random.SystemRandom().randrange(10 ** 8)


fails = []


def check(name, cond, detail=""):
    print(("  PASS  " if cond else "  FAIL  ") + name + ("" if cond else "  -> " + str(detail)))
    if not cond:
        fails.append(name)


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


def data(res):
    return res.get("data") or {}


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

shop = {"name": "Self Owner", "phone": new_phone(), "password": "ownerpass123", "business_name": "Self Cafe " + TAIL,
        "service_type": "cafe", "address": "Tabor Road, Hawassa", "lat": 7.0512, "lng": 38.485}
st, res = call("sg_self_register", shop)
check("registering without an Etel-ID is refused", res.get("success") is False and st == 403 and "Etel-ID" in res.get("message", ""), (st, res))
_o, row, _e = etel_test_db.query_text("SELECT COUNT(*) FROM service_givers WHERE business_name = '%s'" % shop["business_name"])
check("and no shop is made", row.strip() == "0", (row, _e))
if fails:
    print("FAILED: " + ", ".join(fails))
    sys.exit(1)
print("ALL PASS")
