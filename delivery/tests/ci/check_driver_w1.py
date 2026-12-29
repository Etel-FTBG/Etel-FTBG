#!/usr/bin/env python3
"""Driver app W1/W2 (News, ETEL Money, Invite, Vehicle, Fuel). The behaviour is tested in tests/ui_driver_w1.js (run by hand)."""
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


idx, w1, w2, css = (read(p) for p in ("driver/index.html", "js/driver-w1.js", "js/driver-w2.js", "css/driver-w1.css"))
check("driver page loads driver-w1.css, driver-w1.js and driver-w2.js", all(x in idx for x in ("css/driver-w1.css?v=", "js/driver-w1.js?v=", "js/driver-w2.js?v=")))
for name, text in (("js/driver-w1.js", w1), ("js/driver-w2.js", w2), ("css/driver-w1.css", css)):
    check(name + " exists and stays under 30KB", bool(text) and len(text.encode()) < 30000)
    if name.endswith(".js"):
        check(name + " parses", subprocess.call(["node", "--check", os.path.join(ROOT, name)]) == 0)
check("no fee percent and no 'nothing is blocked'", bool(w1) and not re.search(r"\d ?% |commission|nothing is blocked", w1 + w2, re.I))
check("the debt limit is read from the server", "driver_get_debt" in w1 and "d.limit" in w1 and not re.search(r"ETB ?500\b", w1))
check("vehicle types come from the server", "ride_get_vehicle_types" in w2)
if fails:
    print("FAILED: %d" % len(fails))
    sys.exit(1)
print("driver W1 checks passed")
