#!/usr/bin/env python3
"""Driver D8 Profile + documents: code guard. Real proof: tests/ui_driver_profile.js (browser, mocked API, by hand).
Fails on the old code: no new Profile top, no document end dates or statuses, the Extra job card with emoji and a gradient."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
js = rd('js/driver-profile.js'); css = rd('css/driver-profile.css'); idx = rd('driver/index.html'); sw = rd('sw.js'); xj = rd('js/driver-extra-job.js')
need('driver-profile.css?v=1' in idx and 'driver-profile.js?v=1' in idx, 'driver/index.html must load driver-profile.css and driver-profile.js (pins ?v=1)')
need(idx.index('driver-profile.css') < idx.index('driver-contrast.css'), 'driver-profile.css must load before driver-contrast.css')
need('driver-extra-job.js?v=4' in idx, 'driver/index.html must load driver-extra-job.js?v=4')
for k in ('driver_get_compliance_status', 'openComplianceDocuments', 'openVehicleInfoEdit', 'openReferral', 'openReg', 'drv-xj', 'prof-reg-row', 'data-no-i18n', 'd8-old', 'requested_expiry_date', '<= 30'):
    need(k in js, 'driver-profile.js must use ' + k)
need('\\u' in js, 'driver-profile.js: Amharic draft (as \\u escapes) missing')
need('%' not in js, 'driver-profile.js: no % (no fee percent, no modulo)')
need('onclick=' not in js and '.onclick' not in js, 'driver-profile.js: no inline handlers')
for n, t in (('driver-profile.js', js), ('driver-profile.css', css)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only'); need(len(t.encode()) < 30000, n + ': too big')
need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', css), 'driver-profile.css: nothing under 13px')
need(not re.search(r'gradient|glow', css), 'driver-profile.css: no gradient or glow')
need('light-mode' in css and 'd8-old' in css and 'min-width:900px' in css, 'driver-profile.css: light mode, old top hidden, desktop rule')
need(not re.search('[\U0001F300-\U0001FAFF\u2600-\u27BF]', xj), 'driver-extra-job.js: no emoji')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw); need(m and int(m.group(1)) >= 420, 'sw.js CACHE_NAME must be etel-v420 or higher')
for s in ('Finish registration', 'Waiting for review', 'renew now', 'Expired'):
    need(s in rd('i18n/om.js'), 'i18n/om.js lacks "%s" (run tools/i18n/build_langs.py)' % s)
if bad:
    print('check_driver_profile: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_driver_profile: OK')
