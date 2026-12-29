"""Guards the EtelGroup main page and admin page: files, API calls and links are written with a leading slash (/EtelGroup/...), so they work at the
site root (/ and /admin.html) AND inside the folder (/EtelGroup/index.html, /EtelGroup/admin.html). A page-relative "EtelGroup/..." would look for
/EtelGroup/EtelGroup/... when opened inside the folder."""
import os
import re
import sys

root = os.path.abspath(os.path.join(__file__, '..', '..', '..', '..'))
bad = []
for f in ('index.html', 'about.html', 'js/eg-about.js', 'js/eg-join.js', 'admin.html', 'js/admin-r4.js', 'js/companies-r4.js', 'js/main.js', 'js/site-content-r2.js'):
    s = open(os.path.join(root, 'EtelGroup', f), encoding='utf-8', errors='replace').read()
    for i, line in enumerate(s.split('\n'), 1):
        if 'placeholder=' in line:
            continue
        if re.search(r"""(?:href|src|action)=["']EtelGroup/|(?:fetch|apiBase|ETEL_GROUP_API)[^\n]{0,40}['"]EtelGroup/|[:=(]\s*['"]EtelGroup/api/""", line):
            bad.append('EtelGroup/%s:%d page-relative "EtelGroup/" (use /EtelGroup/)' % (f, i))
if bad:
    print('FAIL:\n  ' + '\n  '.join(bad[:20])); sys.exit(1)
print('ok: EtelGroup pages use /EtelGroup/ paths')
