"""Guards the Service Giver app phone header (Phase 2).

css/servicegiver-p2.css gets a phone block (up to 900px wide, where the menu button shows) so the header fits one row without text running out of the
screen: 44px menu button, the shop name and the open/closed line on one short column that is cut with "..." instead of wrapping, text 13px or more.
It must not change the HTML ids or the data-act buttons the app uses (profile menu, go online / offline, sidebar).
"""
import os
import re
import sys

root = __file__.rsplit('/tests/', 1)[0]
bad = []


def read(p):
    path = os.path.join(root, p)
    if not os.path.exists(path):
        bad.append('missing file: ' + p)
        return ''
    with open(path, encoding='utf-8') as f:
        return f.read()


css = read('css/servicegiver-p2.css')
html = read('servicegiver.html')
sw = read('sw.js')
if len(css) > 30 * 1024:
    bad.append('css/servicegiver-p2.css is over 30KB')
m = re.search(r'/\* ==== header \(phone\) ==== \*/(.*?)/\* ==== end header ==== \*/', css, re.S)
blk = m.group(1) if m else ''
if not blk:
    bad.append('css/servicegiver-p2.css needs the "header (phone)" block')
for need in ('@media (max-width: 900px)', '.hamburger', 'width: 44px', 'height: 44px', '.logo-sub', '.user-name', '.user-status', 'text-overflow: ellipsis', 'white-space: nowrap', '.header-right', '.user-profile'):
    if need not in blk:
        bad.append('header block is missing: ' + need)
for m3 in re.finditer(r'font(?:-size)?\s*:[^;]*?\b(\d+)px', blk):
    if int(m3.group(1)) < 13:
        bad.append('header block has text under 13px: ' + m3.group(0))
if re.search(r'gradient|purple|violet', blk, re.I) or re.search(r'text-shadow\s*:(?!\s*none)[^;]+;', blk):
    bad.append('header block has a gradient, purple or glow')
for need in ('data-act="toggleSidebar"', 'data-act="toggleSgProfile"', 'id="profile-name"', 'id="profile-status"', 'data-act="toggleSgOnline"', 'id="profile-avatar"'):
    if need not in html:
        bad.append('servicegiver.html lost: ' + need)
if 'css/servicegiver-p2.css?v=2' not in html and not re.search(r'servicegiver-p2\.css\?v=([2-9]|\d\d)', html):
    bad.append('servicegiver.html must link css/servicegiver-p2.css with ?v=2 or higher')
mm = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
if not mm or int(mm.group(1)) < 378:
    bad.append('sw.js CACHE_NAME must be etel-v378 or later (header fix)')
if bad:
    print('check_sg_header: FAILED')
    for b in bad:
        print('  - ' + b)
    sys.exit(1)
print('check_sg_header: ok')
