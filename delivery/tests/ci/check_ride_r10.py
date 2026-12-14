#!/usr/bin/env python3
"""Ride app R10 (Phase 2 picture 15: I lost something + a tip row in the receipt): code guard. The real proof is tests/ui_ride_r10.js (Playwright, run by hand)
and tests/ride_lost_item_smoke.py (integration). Fails on the old code: no lost-item files, no route, no tip in the receipt."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('ride/index.html'); boot = rd('api/boot.php'); sw = rd('sw.js'); ctl = rd('api/controllers/RideLostController.php'); rc = rd('api/controllers/RideController.php')
css = rd('css/ride-lost.css'); js = rd('js/ride-lost.js'); rec = rd('js/ride-receipt.js'); menu = rd('js/ride-menu.js')
need('ride-lost.css?v=1' in idx and idx.find('ride-lost.css') > idx.find('ride-menu.css'), 'ride/index.html must load ride-lost.css after ride-menu.css')
need('ride-lost.js?v=1' in idx and idx.find('ride-lost.js') > idx.find('ride-menu.js'), 'ride/index.html must load ride-lost.js after ride-menu.js')
need('ride-receipt.js?v=7' in idx, 'ride/index.html must load ride-receipt.js?v=7 (tip row)')
need("case 'ride_lost_item':" in boot and 'RideLostController.php' in boot, 'boot.php must route ride_lost_item')
for k in ('data-r10', 'ride_lost_item', 'ride_history', 'etelOpenLostItem', 'openRideMessages', 'etel:lang', "'dialog'", 'aria-modal', 'role="radio"', 'role="alert"', 'Escape', 'data-no-i18n'):
    need(k in js, 'ride-lost.js is missing: ' + k)
for k in ('html[data-r10', 'min-height:44px', 'var(--brand-primary', 'var(--brand-on-primary', 'var(--brand-accent', 'var(--brand-good-text'):
    need(k in css, 'ride-lost.css is missing: ' + k)
for n, t in (('ride-lost.css', css), ('ride-lost.js', js)):
    need(not re.search(r'gradient\(|glow|purple|text-shadow:[^;n]', t), n + ': no gradient, glow or purple')
    need(not re.search(r'font(-size)?:\s*(\d+\s+)?(1[0-2](\.\d+)?|[0-9](\.\d+)?)px', t), n + ': nothing under 13px')
    need(not re.search(r'[\U0001F300-\U0001FAFF☀-➿]', t), n + ': no emoji')
    need(not re.search(r'Sora|Syne|JetBrains|Cormorant', t), n + ': Outfit + Noto Sans Ethiopic only')
    need(len(t.encode()) < 30000, n + ' too big')
need('onclick=' not in js and 'eval(' not in js, 'no inline handlers, no eval')
need('etelOpenLostItem' in menu and 'h-lost' in menu and 'showRideIssues' in menu, 'the menu Help row must open Lost item and the old problem sheet')
need('tipRow' in rec and 'etelOpenLostItem' in rec, 'the receipt must show the tip row and the I lost something button')
for k in ('ride_lost_items', 'rate_limit_check($pdo, \'lostitem:\'', 'too_old', 'already_sent', 'not_completed', 'INTERVAL 7 DAY', 'passenger_id=?', 'etel_push_send'):
    need(k in ctl, 'RideLostController.php missing: ' + k)
need("'tip'        => $tip" in rc and 'ride_tips' in rc, 'ride_receipt must return the tip')
need(all(ord(ch) < 128 for ch in ctl), 'RideLostController.php must be ASCII only')
need(len(ctl.encode()) < 30000, 'RideLostController.php too big')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 405, 'sw.js CACHE_NAME must be etel-v405 or newer')
if bad:
    print('FAIL check_ride_r10'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_ride_r10')
