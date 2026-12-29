#!/usr/bin/env python3
"""Trip reliability (server): the wiring that must stay in place. The behaviour is tested in tests/ride_trip_reliability_smoke.py."""
import os
import re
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


lib = read("api/lib/ride_still.php")
monitor = read("api/lib/ride_monitor.php")
share = read("api/trip_share.php")
boot = read("api/boot.php")
rc = read("api/controllers/RideController.php")
check("lib/ride_still.php is ASCII and under 30KB", bool(lib) and all(ord(c) < 128 for c in lib) and len(lib) < 30000)
check("the GPS watch reads the phone's last report", "rd.last_seen" in monitor and "MAX(pp.recorded_at)" not in monitor)
check("the answer action is registered", "case 'driver_trip_still_waiting':" in boot and "case 'driver_trip_still_waiting':" in rc)
check("the asking code never ends a trip or writes a fare", "status='arrived'" not in lib and "fare" not in lib.split("define(")[1])
check("the cron asks too", "etel_ride_still_sweep" in read("api/cron_ride_monitor.php"))
check("shared link sends the position age by the database clock", "TIMESTAMPDIFF(SECOND, rd.last_seen, NOW())) AS position_age_seconds" in share)
reply = share.split("'data' => array(")[-1]
check("shared link sends no phone and no price", not re.search(r"'[a-z_]*(phone|fare|price)[a-z_]*'\s*=>", reply))
check("rider answers send the position age", rc.count("AS driver_position_age") == 2 and "'driver_position_age'" in boot)
check("admin shows the filled kilometres", "'gap_km'" in read("api/lib/admin_rides_page.php") and "gap_km" in read("js/admin-rid-dr.js"))
check("migration 124 adds the columns", "gap_km" in read("api/migrations/124_ride_trip_reliability.sql"))
if fails:
    print("FAILED: %d" % len(fails))
    sys.exit(1)
print("ride reliability checks passed")
