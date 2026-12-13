"""
Brand colours (get_brand_colors, admin_brand_colors_check / _save / _reset), through the real server and real tables:
the public read works with no sign-in and sends the ETEL colours when nothing is saved; only an admin may check, save and reset;
bad or unreadable colours are refused with a plain sentence and nothing is saved; a good change is saved, gives ready-made CSS
variables for light and dark, writes the staff log, and reset puts the ETEL colours back.
Needs the running API (php -S ... -t .) and a throwaway test database. Skips cleanly without a database.
"""
import json, os, sys, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

BASE = os.environ.get("ETEL_API_BASE", "http://127.0.0.1:8765/api/")
fails = []


def check(name, cond, detail=""):
    print(("  PASS  " if cond else "  FAIL  ") + name + ("" if cond else "  -> " + str(detail)[:400]))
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


def wipe():
    etel_test_db.run_sql("DELETE FROM app_hub_settings WHERE LEFT(setting_key, 6) = 'brand_'")
    etel_test_db.run_sql("DELETE FROM staff_audit_log WHERE action IN ('brand_colors_save', 'brand_colors_reset')")


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("brand colours")
st, r = call("login", {"phone": "0900000000", "password": "admin1234"})
admin = (r.get("data") or {}).get("token")
st, r = call("login", {"phone": "+251911000001", "password": "etel1234"})
cust = (r.get("data") or {}).get("token")
if not (admin and cust):
    check("demo accounts can sign in", False, (bool(admin), bool(cust)))
    sys.exit(1)
wipe()

st, r = call("get_brand_colors")
d = r.get("data") or {}
check("public read works with no sign-in", st == 200 and r.get("success") is True, (st, str(r)[:200]))
check("nothing saved: custom is false and no variables are sent", d.get("custom") is False and not (d.get("vars") or {}).get("light") and not (d.get("vars") or {}).get("dark"), d)
sl = d.get("slots") or {}
check("four slots with the ETEL defaults", sorted(sl.keys()) == ["accent", "good", "nav", "primary"] and sl["primary"]["light"] == "#F6C22B" and sl["accent"]["light"] == "#1F7BFF", sl)

for a in ("admin_brand_colors_check", "admin_brand_colors_save", "admin_brand_colors_reset"):
    st, r = call(a, {"colors": {}})
    check(a + ": nobody signed in is refused", st == 401, (st, r))
    st, r = call(a, {"colors": {}}, cust)
    check(a + ": a customer is refused", st == 403, (st, r))

good = {"accent": {"l": "#0A6B5C", "d": "#5FD0BE"}, "primary": {"l": "#E8A317"}}
st, r = call("admin_brand_colors_check", {"colors": good}, admin)
d = r.get("data") or {}
check("check: good colours pass and nothing is saved", st == 200 and d.get("ok") is True and not d.get("errors"), d)
check("check: light variables are ready", (d.get("vars") or {}).get("light", {}).get("--brand-accent") == "#0A6B5C", d.get("vars"))
st, r = call("get_brand_colors")
check("check did not save", (r.get("data") or {}).get("custom") is False, r)

bads = [
    ({"accent": {"l": "red"}}, "not a colour"),
    ({"accent": {"l": "#FFFF00"}}, "too light on white"),
    ({"nav": {"l": "#F0F0F0"}}, "too light for white words"),
    ({"primary": {"l": "#7A7A7A"}}, "hard to read words on the button"),
    ({"sos": {"l": "#112233"}}, "SOS is not customisable"),
]
for body, why in bads:
    st, r = call("admin_brand_colors_save", {"colors": body}, admin)
    check("save refused: " + why, st == 400 and r.get("success") is False and len(str(r.get("error") or r.get("message") or "")) > 5, (st, r))
st, r = call("get_brand_colors")
check("refused saves changed nothing", (r.get("data") or {}).get("custom") is False, r)

st, r = call("admin_brand_colors_save", {"colors": good}, admin)
d = r.get("data") or {}
check("save works", st == 200 and r.get("success") is True and d.get("custom") is True, (st, str(r)[:300]))
st, r = call("get_brand_colors")
d = r.get("data") or {}
v = d.get("vars") or {}
check("public read now sends the new colours", d.get("slots", {}).get("accent", {}).get("light") == "#0A6B5C" and d.get("slots", {}).get("primary", {}).get("light") == "#E8A317", d.get("slots"))
check("light and dark variables are sent; untouched slots are not", v.get("light", {}).get("--brand-primary") == "#E8A317" and v.get("dark", {}).get("--brand-accent") == "#5FD0BE" and "--brand-good" not in v.get("light", {}), v)
check("default values are not stored", etel_test_db.query_text("SELECT COUNT(*) FROM app_hub_settings WHERE setting_key = 'brand_primary_d'")[1].strip() == "0")
check("a staff log line was written", etel_test_db.query_text("SELECT COUNT(*) FROM staff_audit_log WHERE action = 'brand_colors_save'")[1].strip() != "0")

st, r = call("admin_brand_colors_reset", {}, admin)
check("reset works", st == 200 and (r.get("data") or {}).get("custom") is False, (st, r))
st, r = call("get_brand_colors")
check("after reset the ETEL colours are back", (r.get("data") or {}).get("custom") is False and (r.get("data") or {}).get("slots", {}).get("accent", {}).get("light") == "#1F7BFF", r)
wipe()
print("\n%d failed" % len(fails) if fails else "\nALL PASSED")
sys.exit(1 if fails else 0)
