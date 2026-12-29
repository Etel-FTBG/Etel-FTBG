#!/usr/bin/env python3
"""Ride and Driver apps load fast: their own fonts (no Google), small vehicle pictures, the small logo. Behaviour: tests/ui_speed_apps.js (run by hand)."""
import os
import re
import struct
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


for app in ("ride", "driver"):
    page, css = read(app + "/index.html"), read("css/%s-bundle.css" % app)
    check(app + ": no Google Fonts request", "fonts.googleapis" not in page + css and "fonts.gstatic" not in page + css)
    check(app + ": its own fonts and the small pictures script", "css/etel-fonts-app.css?v=" in page and 0 < page.find("js/etel-app-pics.js?v=") < page.find("js/release-loader.js"))
check("driver page uses the WebP logo", "etel-driver-coin.png" not in read("driver/index.html"))
check("the fonts named are in delivery/fonts", all(os.path.isfile(os.path.join(ROOT, "css", u)) for u in re.findall(r"url\((\.\./fonts/[^)]+)\)", read("css/etel-fonts-app.css")) or ["missing"]))
big = os.path.join(ROOT, "img", "vehicles")
for f in sorted(x for x in os.listdir(big) if x.endswith(".png")):
    p = os.path.join(big, "app", f[:-4] + ".webp")
    data = open(p, "rb").read() if os.path.isfile(p) else b""
    check("small picture for " + f + " (WebP with transparency, under 30 KB; the PNG stays)", data[:4] == b"RIFF" and data[8:12] == b"WEBP" and len(data) < 30 * 1024 and (b"ALPH" in data[:64] or b"VP8L" in data[:32] or (data[12:16] == b"VP8X" and data[20] & 0x10)))
if fails:
    print("FAILED: %d" % len(fails))
    sys.exit(1)
print("app speed checks passed")
