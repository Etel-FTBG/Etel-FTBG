"""Guards courier documents: actions routed in boot.php, only the courier saves their own documents, only an admin asks for changes,
pictures must be the courier's own uploads, PHP files are ASCII and under 30KB, the courier app and admin page load the scripts. Plain checks on the source."""
import os
import re
import sys

root = os.path.abspath(os.path.join(__file__, '..', '..', '..', '..'))
read = lambda p: open(os.path.join(root, p), encoding='utf-8', errors='replace').read()
bad = []
ctl = read('delivery/api/controllers/CourierDocsController.php')
boot = read('delivery/api/boot.php')
for a in ('courier_docs_get', 'courier_docs_save', 'admin_courier_docs_status', 'admin_courier_ask_changes'):
    if "case '%s':" % a not in ctl or "case '%s'" % a not in boot:
        bad.append(a + ' is not routed')
for f in ('delivery/api/controllers/CourierDocsController.php', 'delivery/api/lib/courier_docs.php'):
    b = open(os.path.join(root, f), 'rb').read()
    if re.search(rb'[^\x00-\x7F]', b) or len(b) > 30000:
        bad.append(f + ' must be ASCII and under 30KB')
for a in ('courier_docs_get', 'courier_docs_save'):
    part = ctl.split("case '%s'" % a)[1].split("case '", 1)[0]
    if "$u['role'] !== 'courier'" not in part:
        bad.append(a + ' must be for couriers only')
ask = ctl.split("case 'admin_courier_ask_changes'")[1]
if "$u['role'] !== 'admin'" not in ask or 'users.manage' not in ask:
    bad.append('only an admin with users.manage may ask a courier for changes')
if 'etel_cdoc_photo' not in ctl or 'intval($uid)' not in read('delivery/api/lib/courier_docs.php'):
    bad.append('a picture must be checked as the courier\'s own upload')
if 'courier-docs.js' not in read('delivery/courier/index.html'):
    bad.append('courier/index.html does not load courier-docs.js')
if 'admin-courier-docs.js' not in read('delivery/admin.html') or 'AdminCourierDocs' not in read('delivery/js/admin-courier-drawer.js'):
    bad.append('the admin courier drawer does not load the documents panel')
for f in ('delivery/js/courier-docs.js', 'delivery/js/admin-courier-docs.js'):
    if re.search(r'on(click|change|submit)=', read(f)):
        bad.append(f + ' must not use inline handlers')
if bad:
    print('FAIL:\n  ' + '\n  '.join(bad)); sys.exit(1)
print('ok: courier documents wired')
