#!/usr/bin/env python3
"""Ride app W1 (Last seen, Cancel, Tip, Schedule). The behaviour is tested in tests/ui_ride_w1.js (run by hand)."""
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
fails = []


def read(p):
    f = os.path.join(ROOT, p)
    return open(f, encoding="utf-8").read() if os.path.exists(f) else ""


def check(name, cond):
    print(("  ok   " if cond else "  FAIL ") + name)
    if not cond:
        fails.append(name)


idx, w1, sch, tip, css = (read(p) for p in ("ride/index.html", "js/ride-w1.js", "js/ride-w1-schedule.js", "js/ride-tip.js", "css/ride-w1.css"))
check("ride page loads ride-w1.css, ride-w1.js and ride-w1-schedule.js", all(x in idx for x in ("css/ride-w1.css?v=", "js/ride-w1.js?v=", "js/ride-w1-schedule.js?v=")))
for name, text in (("js/ride-w1.js", w1), ("js/ride-w1-schedule.js", sch), ("js/ride-tip.js", tip), ("css/ride-w1.css", css)):
    check(name + " exists and stays under 30KB", bool(text) and len(text.encode()) < 30000)
    if name.endswith(".js"):
        check(name + " parses", subprocess.call(["node", "--check", os.path.join(ROOT, name)]) == 0)
check("cancel goes through the normal submitCancel", "window.submitCancel(null," in w1 and "cancel_ride" not in w1)
check("schedule uses the same server calls", all(x in sch for x in ("'ride_schedule'", "'ride_get_scheduled'", "'ride_cancel_scheduled'")))
check("bank accounts come from the server only", "d.accounts" in tip and not re.search(r"\d{8,}", tip))
check("the windows stay under SOS (9500)", bool(css) and all(int(z) < 9500 for z in re.findall(r"z-index:(\d+)", css)))
check("no fee percent", bool(w1) and not re.search(r"\d ?% |commission", w1 + sch))
if fails:
    print("FAILED: %d" % len(fails))
    sys.exit(1)
print("ride W1 checks passed")
