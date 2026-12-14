#!/usr/bin/env python3
"""Driver app D0 (Phase 2 live bugs): code guard. The real proof is tests/ui_driver_d0.js (run by hand, Playwright).
Fails on the old code: no driver-d0 files, Sora / Syne / JetBrains, a fee percent in the driver app, gradients and text under 13px in the
driver's own CSS, a debt bar that only shows from 80% of the limit."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('driver/index.html'); sw = rd('sw.js')
css, js, debt = rd('css/driver-d0.css'), rd('js/driver-d0.js'), rd('js/driver-debt-note.js')
need('driver-d0.css' in idx and 'driver-d0.js' in idx, 'driver/index.html must load driver-d0.css and driver-d0.js')
need(not re.search(r'family=(Sora|Syne|JetBrains)', idx), 'driver/index.html must not request Sora, Syne or JetBrains Mono')
for f in ('css/driver-bundle.css', 'css/driver.css', 'css/etel-driver-premium.css', 'driver/index.html'):
    t = rd(f)
    need(not re.search(r"(Sora|Syne|JetBrains Mono|Cormorant)", t), f + ': Sora / Syne / JetBrains Mono / Cormorant must be gone')
    need('gradient(' not in t, f + ': no gradients')
    need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), f + ': nothing under 13px')
for f in ('driver/index.html', 'js/driver-statement.js', 'js/driver-commission-note.js', 'js/driver-fee-label.js', 'js/driver-debt-note.js', 'js/driver-d0.js'):
    t = rd(f)
    need(not re.search(r'Platform fee \(|Net earnings \(|commission \(\d|\(5%\)|\(95%\)|5% commission|Etel takes 5|5% of every|5% of each', t), f + ': no fee percent in the driver app')
need('driver_get_commission' not in rd('js/driver-fee-label.js'), 'driver-fee-label.js must not read or show the rate')
need('d.owed >= d.limit * 0.8' not in debt and 'etel-debt-note-money' in debt and '#req-sheet' in debt, 'driver-debt-note.js: the "You owe Etel" card must always show on Home and Money')
need('driver_get_debt' in debt and 'You owe Etel' in debt, 'driver-debt-note.js must use driver_get_debt and say "You owe Etel"')
need('Try again' in debt, 'driver-debt-note.js: an error state ("Try again") is needed')
need('\\p{Extended_Pictographic}' in js and 'MutationObserver' in js and 'etel-icons.svg' in js, 'driver-d0.js: emoji must become icons as they appear')
need('gradient' in js and 'font-size' in js, 'driver-d0.js must flatten gradients and raise small sizes')
for n, t in (('driver-d0.css', css), ('driver-d0.js', js), ('driver-debt-note.js', debt)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
    need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), n + ': nothing under 13px')
need(not re.search(r'gradient|glow', css), 'driver-d0.css: no gradient or glow')
need('onclick=' not in js and 'onclick=' not in debt, 'no inline handlers in the new scripts')
for f, v in (('driver-d0.css', '?v=1'), ('driver-d0.js', '?v=1'), ('driver-debt-note.js', '?v=2'), ('driver-fee-label.js', '?v=2'),
             ('driver-commission-note.js', '?v=2'), ('driver-statement.js', '?v=3'), ('driver-i18n.js', '?v=10'), ('driver-bundle.css', '?v=1.7'), ('etel-driver-premium.css', '?v=20261214')):
    need(f + v in idx, 'driver/index.html: %s must be %s' % (f, v))
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 406, 'sw.js CACHE_NAME must be etel-v406 or newer')
if bad:
    print('FAIL check_driver_d0'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_driver_d0')
