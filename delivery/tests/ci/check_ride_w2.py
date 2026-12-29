#!/usr/bin/env python3
"""Ride app W2 (Saved places, Settings, Report, Support, Invite, driver card). The behaviour is tested in tests/ui_ride_w2.js (run by hand)."""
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


idx, w2, more, css = (read(p) for p in ("ride/index.html", "js/ride-w2.js", "js/ride-w2-more.js", "css/ride-w2.css"))
check("ride page loads ride-w2.css, ride-w2.js and ride-w2-more.js", all(x in idx for x in ("css/ride-w2.css?v=", "js/ride-w2.js?v=", "js/ride-w2-more.js?v=")))
for name, text in (("js/ride-w2.js", w2), ("js/ride-w2-more.js", more), ("css/ride-w2.css", css)):
    check(name + " exists and stays under 30KB", bool(text) and len(text.encode()) < 30000)
    if name.endswith(".js"):
        check(name + " parses", subprocess.call(["node", "--check", os.path.join(ROOT, name)]) == 0)
check("the same server actions as before", all(x in w2 for x in ("customer_add_address", "customer_update_address", "ride_add_favorite_route", "customer_update_settings", "change_password")) and all(x in more for x in ("submit_ride_issue", "customer_send_message", "customer_get_referral_info")))
check("no sample or fixed phone number or Telegram name", bool(more) and not re.search(r"\+251\d{6,}|t\.me/[a-z]{4,}", w2 + more))
check("support contacts come from Admin > ETEL app", "get_hub_apps" in more)
if fails:
    print("FAILED: %d" % len(fails))
    sys.exit(1)
print("ride W2 checks passed")
