"""
Audit C6: the peak-hour schedule guard. admin_update_ride_peak_windows with dry_run=1 only CHECKS (nothing is saved) and
returns the warnings, including names that do not match the times (the 17 Nov live schedule: "Morning rush" at 18:00).
The real save returns the same warnings. admin_get_ride_peak_windows shows them for the stored schedule.

Needs the running API (php -S ... -t .), the seeded demo admin and require_admin_2fa = 0 (run_integration.sh sets it).
Skips cleanly without a database or the demo admin.
"""
import json
import os
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

API_URL = os.environ.get("ETEL_API_URL", "http://127.0.0.1:8765/api/boot.php")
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


def q1(sql):
    ok, out, err = etel_test_db.query_text(sql)
    return out.strip() if ok else None


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)
s, r = call("login", {"phone": "0900000000", "password": "admin1234"})
admin = (r.get("data") or {}).get("token")
if not admin:
    print("SKIP no seeded demo admin (or two-step is on); see the header")
    sys.exit(0)

print("peak schedule guard")
before = q1("SELECT rule_value FROM pricing_rules WHERE rule_key='ride_peak_windows'")
BAD = [{"label": "Morning rush", "days": [1, 2, 3, 4, 5, 6, 7], "start": "18:00", "end": "20:00", "multiplier": 1.2},
       {"label": "Evening", "days": [1, 2, 3, 4, 5, 6, 7], "start": "12:00", "end": "14:00", "multiplier": 1.2}]
GOOD = [{"label": "Morning rush", "days": [1, 2, 3, 4, 5], "start": "06:30", "end": "09:00", "multiplier": 1.2}]
try:
    s, r = call("admin_update_ride_peak_windows", {"windows": BAD, "dry_run": 1}, admin)
    d = r.get("data") or {}
    txt = " | ".join(d.get("warnings") or [])
    check("dry run answers ok and says it saved nothing", r.get("success") is True and d.get("saved") is False, (s, r))
    check("dry run flags the morning name at 18:00", '"Morning rush" is named for the morning but it starts at 18:00' in txt, txt)
    check("dry run flags the evening name at 12:00", '"Evening" is named for the evening but it starts at 12:00' in txt, txt)
    check("nothing was written by the dry run", q1("SELECT rule_value FROM pricing_rules WHERE rule_key='ride_peak_windows'") == before)
    s, r = call("admin_update_ride_peak_windows", {"windows": [{"label": "X", "days": [], "start": "06:00", "end": "09:00"}], "dry_run": 1}, admin)
    check("a dry run still refuses a broken window (no days)", r.get("success") is False and s == 400, (s, r))
    s, r = call("admin_update_ride_peak_windows", {"windows": GOOD, "dry_run": 1}, admin)
    check("a good schedule: dry run has no warnings", r.get("success") is True and (r.get("data") or {}).get("warnings") == [], r)
    s, r = call("admin_update_ride_peak_windows", {"windows": BAD}, admin)
    check("the real save works and returns the same warnings", r.get("success") is True and any("named for the morning" in w for w in (r.get("data") or {}).get("warnings", [])), (s, r))
    s, r = call("admin_get_ride_peak_windows", {}, admin)
    check("the stored schedule shows the warnings on the screen", any("named for the evening" in w for w in (r.get("data") or {}).get("warnings", [])), r)
    s, r = call("admin_update_ride_peak_windows", {"windows": BAD, "dry_run": 1}, None)
    check("a dry run needs an admin", r.get("success") is False and s in (401, 403), (s, r))
finally:
    if before is None or before == "":
        etel_test_db.run_sql("DELETE FROM pricing_rules WHERE rule_key='ride_peak_windows'")
    else:
        etel_test_db.run_sql("UPDATE pricing_rules SET rule_value='%s' WHERE rule_key='ride_peak_windows'" % before.replace("'", "''"))

print("")
print("FAILED: %d" % len(fails) if fails else "all passed")
sys.exit(1 if fails else 0)
