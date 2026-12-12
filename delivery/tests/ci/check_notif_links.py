"""Every page a bell notification links to must be a real admin page (a panel in admin.html or one a script builds).
A link to a page that does not exist opens a blank page (the old 'systemhealth' and 'sos' links did)."""
import os, re, sys, glob
root = __file__.rsplit('/tests/', 1)[0]
src = open(os.path.join(root, 'api/lib/admin_notifications.php'), encoding='utf-8').read()
html = open(os.path.join(root, 'admin.html'), encoding='utf-8').read()
built = set()
for p in glob.glob(os.path.join(root, 'js/*.js')):
    t = open(p, encoding='utf-8').read()
    for m in re.finditer(r"ensurePanel\(\s*'([a-z_]+)'", t):
        built.add(m.group(1))
pages = set(re.findall(r'id="panel-([a-z_]+)"', html)) | built
links = set(re.findall(r"etel_notif_item\([^;]*?'([a-z_]+)'\);", src, re.S))
bad = sorted(l for l in links if l not in pages)
if not links:
    bad.append('no notification links found (pattern broke)')
for b in bad:
    print('notification links to a page that does not exist: ' + b)
if bad:
    sys.exit(1)
print('ok: notification links', sorted(links))
