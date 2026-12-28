#!/usr/bin/env python3
"""The in-app updater file delivery/app/version.json must offer the newest APK build.

Newest build: GitHub release app-build-4 (ETEL app 1.7.1, version code 20, 28 Dec 2026).
When a newer APK is published, raise LATEST_* here together with version.json.
"""
import json, re, sys
from pathlib import Path

LATEST_CODE = 20
LATEST_SHA = "1b037d2871b0e0efab5dd6330fccbfeccd44d7a8d60d07f40e07d4cac5935249"
LATEST_SIZE = 48554337

p = Path(__file__).resolve().parents[2] / "app" / "version.json"
raw = p.read_bytes()
errors = []
try:
    raw.decode("ascii")
except UnicodeDecodeError:
    errors.append("version.json must be ASCII only")
try:
    j = json.loads(raw)
except Exception as e:
    print("FAIL: version.json is not valid JSON:", e)
    sys.exit(1)

if not isinstance(j.get("versionCode"), int) or j["versionCode"] < LATEST_CODE:
    errors.append("versionCode must be an integer >= %d (got %r)" % (LATEST_CODE, j.get("versionCode")))
if j.get("versionCode") == LATEST_CODE:
    if j.get("sha256") != LATEST_SHA:
        errors.append("sha256 must be the app-build-4 hash")
    if j.get("sizeBytes") != LATEST_SIZE:
        errors.append("sizeBytes must be %d" % LATEST_SIZE)
if not re.fullmatch(r"\d+\.\d+\.\d+", str(j.get("versionName", ""))):
    errors.append("versionName must look like 1.7.0")
if j.get("url") != "etel.apk" and not str(j.get("url", "")).startswith("https://"):
    errors.append("url must be etel.apk or an https address")
if j.get("sha256") and not re.fullmatch(r"[0-9a-f]{64}", j["sha256"]):
    errors.append("sha256 must be 64 lowercase hex characters")
if not isinstance(j.get("required"), bool):
    errors.append("required must be true or false")
notes = j.get("notes", [])
if not isinstance(notes, list) or len(notes) > 8 or not all(isinstance(n, str) and 0 < len(n) <= 80 for n in notes):
    errors.append("notes must be at most 8 short text lines")

if errors:
    for e in errors:
        print("FAIL:", e)
    sys.exit(1)
print("OK: version.json offers version code %d" % j["versionCode"])
