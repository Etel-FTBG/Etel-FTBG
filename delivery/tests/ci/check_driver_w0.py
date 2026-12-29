#!/usr/bin/env python3
"""Driver app W0 (location check, GPS stopped, trip finished?, Help). The behaviour is tested in tests/ui_driver_w0.js (run by hand)."""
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


idx, js, css = read("driver/index.html"), read("js/driver-w0.js"), read("css/driver-w0.css")
check("driver page loads driver-w0.css and driver-w0.js", "css/driver-w0.css?v=" in idx and "js/driver-w0.js?v=" in idx)
check("loaded after the other driver add-ons", idx.find("js/driver-w0.js") > idx.find("js/driver-ontrip.js") > 0)
check("files exist and stay under 30KB", bool(js) and bool(css) and len(js.encode()) < 30000 and len(css.encode()) < 30000)
check("the script parses", bool(js) and subprocess.call(["node", "--check", os.path.join(ROOT, "js/driver-w0.js")]) == 0)
check("no sample or fixed phone number or Telegram name", bool(js) and not re.search(r"\+251\d{6,}|t\.me/[a-z]{4,}", js))
check("contacts come from Admin > ETEL app", "get_hub_apps" in js and "support_phone" in js and "support_telegram" in js and "support_email" in js)
check("End trip is the normal one; it never writes the trip itself", "window.arrivedRide(" in js and "'driver_arrived'" not in js)
check("the windows stay under SOS (9500)", bool(css) and all(int(z) < 9500 for z in re.findall(r"z-index:(\d+)", css)))
check("no fee percent", bool(js) and not re.search(r"\d ?%|commission", js))
if fails:
    print("FAILED: %d" % len(fails))
    sys.exit(1)
print("driver W0 checks passed")
