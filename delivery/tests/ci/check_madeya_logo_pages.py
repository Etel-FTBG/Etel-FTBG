#!/usr/bin/env python3
"""Etel Madeya (4 Dec 2026): every page that shows the Madeya logo uses the new badge (assets/img/etel-madeya-badge.webp), none the old etel-logo.png:
the public page, the admin and controller sign-in and headers, and the daily summary page."""
import os, re, sys
R = os.path.join(os.path.dirname(__file__), '..', '..', '..')
bad = []
for f in ('EtelMadeya/includes/driver_frame.php', 'EtelMadeya/admin/index.php', 'EtelMadeya/controller.php', 'EtelMadeya/includes/summary_page.php'):
    t = open(os.path.join(R, f), encoding='utf-8').read()
    if 'etel-logo.png' in t: bad.append(f + ' still uses the old etel-logo.png')
    if 'etel-madeya-badge.webp' not in t: bad.append(f + ' must use etel-madeya-badge.webp')
if not os.path.exists(os.path.join(R, 'EtelMadeya/assets/img/etel-madeya-badge.webp')): bad.append('the badge picture is missing')
if bad:
    print('FAIL check_madeya_logo_pages:\n - ' + '\n - '.join(bad)); sys.exit(1)
print('ok check_madeya_logo_pages')
