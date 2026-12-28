#!/usr/bin/env python3
"""Driving licence end date as the 4th driver document. Code guard. Real proofs: tests/driver_licence_smoke.py (real server + database, run by the integration job),
tests/driver_licence_doc_test.php (pure), tests/ui_driver_docs.js (browser, by hand).
Fails on the old code: no licence column / type, the review queue ENUM of three names, the Documents list of three."""
import os, re, subprocess, shutil, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
raw = open(os.path.join(D, 'api/lib/driver_licence_doc.php'), 'rb').read()
need(not re.search(rb'[^\x00-\x7f]', raw) and len(raw) < 30000, 'api/lib/driver_licence_doc.php: ASCII only and under 30KB')
lib = raw.decode('ascii', 'replace')
for k in ("'driving_licence'", 'driving_licence_expiry_date', 'driving_licence_receipt_url', 'MODIFY doc_type VARCHAR(40)', 'etel_compliance_doc_types', 'etel_licence_doc_ensure'):
    need(k in lib, 'driver_licence_doc.php must have ' + k)
rc = rd('api/controllers/RideController.php')
need('doc_type VARCHAR(40) NOT NULL' in rc and "doc_type ENUM('insurance'" not in rc, 'RideController.php: the review queue has a text doc_type (not the 3-name ENUM)')
need('etel_compliance_doc_types()' in rc and 'driving_licence_expiry_date, driving_licence_receipt_url' in rc, 'RideController.php: status and submit know the 4th document')
need("fail('Drivers only', 403);" in rc[rc.index("case 'driver_submit_compliance_document'"):rc.index("case 'driver_get_demand'")], 'driver_submit_compliance_document: only a driver can send a document')
ra = rd('api/controllers/RideAdminController.php')
need(ra.count("'driving_licence_expiry_date'") >= 1 and 'rd.driving_licence_expiry_date' in ra and "etel_compliance_doc_types(), true)" in ra, 'RideAdminController.php: list, update and approve know the driving licence (and approve only takes a known document name)')
need("'driving_licence'       => $doc($d['driving_licence_expiry_date']" in rd('api/controllers/NfcController.php'), 'NfcController.php: the traffic check shows the driving licence')
need("'driver_driving_licence_photo'" in rd('api/upload.php'), 'upload.php: driver_driving_licence_photo')
dd = rd('api/lib/driver_docs.php')
need('dd_licence_flag' in dd and "$t['driving_licence'] = 'driving licence'" in dd and 'a photo of the new licence' in dd, 'driver_docs.php: reminders and the going-online switch name the licence')
for f, k in (('js/driver-docs.js', "['driving_licence', 'licence', 'idcard']"), ('js/driver-profile.js', "['driving_licence', 'licence', 'idcard']"), ('js/admin-rides.js', "driving_licence:'Driving Licence'"), ('js/admin-rides-desk.js', "['driving_licence', 'Driving licence']")):
    need(k in rd(f), f + ' must list the driving licence')
idx = rd('driver/index.html'); adm = rd('admin.html')
need('driver-docs.js?v=2' in idx and 'driver-profile.js?v=3' in idx and 'admin-rides.js?v=5' in adm and 'admin-rides-desk.js?v=4' in adm, '?v= of driver-docs (2), driver-profile (3), admin-rides (5), admin-rides-desk (4)')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", rd('sw.js')); need(m and int(m.group(1)) >= 462, 'sw.js CACHE_NAME must be etel-v462 or higher')
need(not re.search('%', rd('js/driver-docs.js')) and not re.search('%', rd('js/driver-profile.js')), 'driver JS: no percent character')
if shutil.which('php'):
    r = subprocess.run(['php', os.path.join(D, 'tests/driver_licence_doc_test.php')], capture_output=True, text=True)
    need(r.returncode == 0, 'tests/driver_licence_doc_test.php failed: ' + (r.stdout + r.stderr).strip()[:300])
if bad:
    print('check_driver_licence_doc: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_driver_licence_doc: OK')
