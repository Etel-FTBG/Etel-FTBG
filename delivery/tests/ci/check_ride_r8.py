#!/usr/bin/env python3
"""Ride app R8 (Phase 2 picture 13: Street Hail by driver code): code guard. The real proof is tests/ui_ride_r8.js, tests/ui_driver_hail_code.js (Playwright, run by hand)
and tests/ride_hail_link_smoke.py (integration). Fails on the old code: no hail files, nothing in the pages loads them, no server action."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('ride/index.html'); didx = rd('driver/index.html'); boot = rd('api/boot.php'); sw = rd('sw.js')
rcss = rd('css/ride-hail.css'); rjs = rd('js/ride-hail.js'); dcss = rd('css/driver-hail-code.css'); djs = rd('js/driver-hail-code.js')
lib = rd('api/lib/ride_hail_link.php'); ctl = rd('api/controllers/RideHailController.php')
need('ride-hail.css?v=1' in idx and idx.find('ride-hail.css') > idx.find('ride-history.css'), 'ride/index.html must load ride-hail.css after ride-history.css')
need('ride-hail.js?v=1' in idx and idx.find('ride-hail.js') > idx.find('ride-history.js'), 'ride/index.html must load ride-hail.js after ride-history.js')
need('driver-hail-code.css?v=1' in didx and 'driver-hail-code.js?v=2' in didx, 'driver/index.html must load driver-hail-code.css and .js')
need("case 'driver_hail_code': case 'ride_hail_link':" in boot and 'RideHailController.php' in boot, 'boot.php must route driver_hail_code and ride_hail_link')
for k in ('data-r8', 'ride_hail_link', 'switchRideTab', 'setManualKm', 'BarcodeDetector', 'jsQR', 'hail=', 'etel:lang', 'role="dialog"', 'aria-modal', 'role="radio"', 'role="alert"', 'getUserMedia', 'etel_hail_pending'):
    need(k in rjs, 'ride-hail.js is missing: ' + k)
for k in ('html[data-r8', 'min-height:44px', 'dashed', 'var(--brand-primary', 'var(--brand-on-primary', 'var(--brand-accent', 'var(--brand-good-text'):
    need(k in rcss, 'ride-hail.css is missing: ' + k)
for k in ('driver_hail_code', 'hc-card', 'qrcode.min.js', 'data-no-i18n', 'etel:lang'):
    need(k in djs, 'driver-hail-code.js is missing: ' + k)
need('min-height:44px' in dcss and 'var(--brand-primary' in dcss, 'driver-hail-code.css: 44px targets and the brand gold button')
for n, t in (('ride-hail.css', rcss), ('ride-hail.js', rjs), ('driver-hail-code.css', dcss), ('driver-hail-code.js', djs)):
    need(not re.search(r'gradient\(|glow|purple|text-shadow:[^;n]', t), n + ': no gradient, glow or purple')
    need(not re.search(r'font(-size)?:\s*(\d+\s+)?(1[0-2](\.\d+)?|[0-9](\.\d+)?)px', t), n + ': nothing under 13px')
    need(not re.search(r'[\U0001F300-\U0001FAFF☀-➿]', t), n + ': no emoji')
    need(not re.search(r'Sora|Syne|JetBrains|Cormorant', t), n + ': Outfit + Noto Sans Ethiopic only')
    need(len(t.encode()) < 30000, n + ' too big')
need('onclick=' not in rjs + djs and 'eval(' not in rjs + djs, 'no inline handlers, no eval')
need(not re.search(r'commission|fee_pct|fee percent', rjs + djs, re.I), 'never show a fee percent')
# server: guessing is limited, the rider must be near, the driver must be free, ASCII only, small files
for k in ('hailcode:', 'ETEL_HAIL_MAX_M', 'ETEL_HAIL_FRESH_S', 'rides_get_active_for_driver', 'etel_area_check_point', 'etel_ride_debt_state', 'random_int', 'too_far', 'driver_busy', 'rider_busy', 'driver_offline'):
    need(k in lib or k in ctl, 'ride_hail_link.php / RideHailController.php missing: ' + k)
need("rate_limit_check($pdo, 'hailcode:'" in ctl and "'hailtry:'" in ctl, 'ride_hail_link must rate limit wrong codes and every try')
for n, t in (('ride_hail_link.php', lib), ('RideHailController.php', ctl)):
    need(all(ord(ch) < 128 for ch in t), n + ' must be ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 403, 'sw.js CACHE_NAME must be etel-v403 or newer')
if bad:
    print('FAIL check_ride_r8'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_ride_r8')
