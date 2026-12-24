#!/usr/bin/env python3
"""Driver D10a: Documents pop-up, "Fix my documents" on Home, the shared pop-up look and the Chats tab. Code guard. Real proof: tests/ui_driver_docs.js (browser, mocked API, by hand).
Fails on the old code: the old dark and gold "Compliance Documents" box, no Home line, old pop-up gradient, the old news cards."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
js = rd('js/driver-docs.js'); mc = rd('css/driver-modal.css'); cc = rd('css/driver-chats.css'); idx = rd('driver/index.html'); sw = rd('sw.js'); pr = rd('js/driver-profile.js')
need('driver-modal.css?v=1' in idx and 'driver-chats.css?v=1' in idx and 'driver-docs.js?v=1' in idx, 'driver/index.html must load driver-modal.css, driver-chats.css and driver-docs.js (pins ?v=1)')
need(idx.index('driver-modal.css') < idx.index('driver-contrast.css') and idx.index('driver-chats.css') < idx.index('driver-contrast.css'), 'the new D10 css must load before driver-contrast.css')
need('driver-profile.js?v=2' in idx, 'driver/index.html must load driver-profile.js?v=2')
for k in ('driver_get_compliance_status', 'driver_submit_compliance_document', 'driverUploadReceiptPhoto', 'openComplianceDocuments', 'openComplianceDocSubmitForm', 'EtelDocs', 'etel:docs-changed', 'd2-slot-debt', 'data-no-i18n', 'role="group"', 'min="'):
    need(k in js, 'driver-docs.js must use ' + k)
need('EtelDocs' in pr, 'driver-profile.js must open a document through EtelDocs')
need('\\u' in js, 'driver-docs.js: Amharic draft (as \\u escapes) missing')
need('%' not in js, 'driver-docs.js: no % (no fee percent, no modulo)')
need('onclick=' not in js and '.onclick' not in js, 'driver-docs.js: no inline handlers')
for n, t in (('driver-docs.js', js), ('driver-modal.css', mc), ('driver-chats.css', cc)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only'); need(len(t.encode()) < 30000, n + ': too big')
for n, t in (('driver-modal.css', mc), ('driver-chats.css', cc)):
    need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), n + ': nothing under 13px')
    need(not re.search(r'gradient|glow', t.replace('background-image:none', '')), n + ': no gradient or glow')
    need('light-mode' in t, n + ': light mode')
need(':not(.tw-on)' in mc and 'd10-fix' in mc and 'd10-docs' in mc, 'driver-modal.css: shared pop-up look (not the top-up), the Documents pop-up and the Home line')
need('news-new-badge' in cc and 'chat-row' in cc and 'news-card' in cc, 'driver-chats.css: the Chats tab')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw); need(m and int(m.group(1)) >= 447, 'sw.js CACHE_NAME must be etel-v447 or higher')
for s in ('Fix my documents', 'Send for review', 'Pick the end date printed on the document.'):
    need(s in rd('i18n/om.js'), 'i18n/om.js lacks "%s" (run tools/i18n/build_langs.py)' % s)
if bad:
    print('check_driver_docs: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_driver_docs: OK')
