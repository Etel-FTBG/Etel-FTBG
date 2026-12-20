"""customer_get_promos: the Home screen asks which free-delivery rule is live. Read-only, no login, never returns a promo CODE,
ignores codes that are off, not started, expired, used up, first-order-only or not free delivery.

Needs the running API (php -S ... -t .) and a throwaway test database. Skips cleanly without a database."""
import json
import os
import sys
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

API_URL = os.environ.get("ETEL_API_URL", "http://127.0.0.1:8765/api/boot.php")
TAIL = str(int(time.time()))[-6:]
fails = []


def check(name, cond, detail=""):
    print(("  PASS  " if cond else "  FAIL  ") + name + ("" if cond else "  -> " + str(detail)))
    if not cond:
        fails.append(name)


def get():
    with urllib.request.urlopen(API_URL + "?action=customer_get_promos", timeout=30) as f:
        return f.status, f.read().decode()


def promo(suffix, kind, minimum, extra=""):
    code = "T%s%s" % (TAIL, suffix)
    etel_test_db.run_sql("INSERT INTO promo_codes (code, discount_type, value, min_subtotal, is_active%s) VALUES ('%s','%s',0,%s,1%s)" % (
        (", " + extra.split("=")[0]) if extra else "", code, kind, minimum, (", " + extra.split("=", 1)[1]) if extra else ""))
    return code


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("customer promos (Home free-delivery tag)")
etel_test_db.run_sql("UPDATE promo_codes SET is_active=0 WHERE discount_type='free_delivery'")
st, raw = get()
res = json.loads(raw)
check("works without a login", st == 200 and res.get("success") is True, raw)
check("nothing live: free_delivery_min is null", (res.get("data") or {}).get("free_delivery_min") is None, raw)

a = promo("A", "free_delivery", 700)
b = promo("B", "free_delivery", 500)
st, raw = get()
d = json.loads(raw).get("data") or {}
check("lowest live free-delivery minimum is returned (500)", d.get("free_delivery_min") == 500, raw)
check("no promo code is handed out", a not in raw and b not in raw and "code" not in raw.lower(), raw)

etel_test_db.run_sql("UPDATE promo_codes SET expires_at = DATE_SUB(NOW(), INTERVAL 1 DAY) WHERE code='%s'" % b)
st, raw = get()
check("an expired code is ignored (700 is next)", (json.loads(raw).get("data") or {}).get("free_delivery_min") == 700, raw)
etel_test_db.run_sql("UPDATE promo_codes SET expires_at=NULL, max_uses=1, used_count=1 WHERE code='%s'" % b)
st, raw = get()
check("a used-up code is ignored", (json.loads(raw).get("data") or {}).get("free_delivery_min") == 700, raw)
etel_test_db.run_sql("UPDATE promo_codes SET max_uses=NULL, used_count=0, first_order_only=1 WHERE code='%s'" % b)
st, raw = get()
check("a first-order-only code is not shown to everyone", (json.loads(raw).get("data") or {}).get("free_delivery_min") == 700, raw)
etel_test_db.run_sql("UPDATE promo_codes SET first_order_only=0, starts_at=DATE_ADD(NOW(), INTERVAL 2 DAY) WHERE code='%s'" % b)
st, raw = get()
check("a code that has not started is ignored", (json.loads(raw).get("data") or {}).get("free_delivery_min") == 700, raw)
etel_test_db.run_sql("UPDATE promo_codes SET starts_at=NULL, discount_type='percent', value=50 WHERE code='%s'" % b)
st, raw = get()
check("a percent code is not a free-delivery rule", (json.loads(raw).get("data") or {}).get("free_delivery_min") == 700, raw)

etel_test_db.run_sql("DELETE FROM promo_codes WHERE code IN ('%s','%s')" % (a, b))
if fails:
    print("FAILED: " + ", ".join(fails))
    sys.exit(1)
print("All customer promo checks passed")
