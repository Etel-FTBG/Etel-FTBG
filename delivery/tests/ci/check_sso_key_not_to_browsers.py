#!/usr/bin/env python3
"""The full Etel-ID session key must not reach web pages (they would keep it in page storage, where any script can read it).
Delivery sends it only when the ETEL app asks (want_sso); the Etel-ID sign-in page never sends it."""
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', '..')


def read(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as f:
        return f.read()


bad = []
auth = read('delivery/api/controllers/AuthController.php')
lines = [l for l in auth.splitlines() if re.search(r"'sso_token'\s*=>", l)]
if len(lines) != 1 or "!empty($body['want_sso'])" not in lines[0]:
    bad.append('AuthController.php: sso_token must be answered only when the ETEL app sends want_sso')
if re.search(r"'sso_token'\s*=>", read('EtelId/includes/class-etelid-auth-ajax.php')):
    bad.append('class-etelid-auth-ajax.php: the Etel-ID sign-in page must not be sent the session key')

if bad:
    print('\n'.join(bad))
    sys.exit(1)
print('OK: the Etel-ID session key is not sent to web pages.')
