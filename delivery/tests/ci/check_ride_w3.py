#!/usr/bin/env python3
"""Shared trip page (ride/share.html). The behaviour is tested in tests/ui_ride_w3.js (run by hand)."""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
page = open(os.path.join(ROOT, "ride/share.html"), encoding="utf-8").read()
fails = []


def check(name, cond):
    print(("  ok   " if cond else "  FAIL ") + name)
    if not cond:
        fails.append(name)


check("under 30KB", len(page.encode()) < 30000)
check("data only from trip_share.php (plus the map key)", "api/trip_share.php" in page and set(re.findall(r"action=(\w+)", page)) <= {"get_config"})
check("shows no phone number and no price field", not re.search(r"\b(d|last)\.\w*(phone|fare|price)\w*", page))
check("says how old the position is", "position_age_seconds" in page)
check("no Google Fonts and no emoji", "fonts.googleapis" not in page and not re.search("[\U0001F300-\U0001FAFF\u2600-\u27BF]", page))
check("no floating button over the page", 'data-fab="off"' in page)
if fails:
    print("FAILED: %d" % len(fails))
    sys.exit(1)
print("ride share page checks passed")
