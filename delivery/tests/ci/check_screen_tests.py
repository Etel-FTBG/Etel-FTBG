#!/usr/bin/env python3
"""Keeps the long rider screen tests split in an English and an Amharic half, so each finishes in under 9 minutes."""
import os
import sys

T = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bad = []
for n in ("10", "11"):
    main, am = os.path.join(T, "ui_ride_r%s.js" % n), os.path.join(T, "ui_ride_r%s_am.js" % n)
    if "process.env.ETEL_LANG" not in open(main, encoding="utf-8").read():
        bad.append("ui_ride_r%s.js must run one language at a time (ETEL_LANG)" % n)
    if not os.path.isfile(am) or "ui_ride_r%s.js" % n not in open(am, encoding="utf-8").read():
        bad.append("ui_ride_r%s_am.js must run the Amharic half" % n)
if bad:
    print("FAIL check_screen_tests")
    for b in bad:
        print(" -", b)
    sys.exit(1)
print("ok check_screen_tests")
