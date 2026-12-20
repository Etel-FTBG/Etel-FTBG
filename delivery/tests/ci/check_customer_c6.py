"""Customer app C6 (Track): map first with a big arrival time, status in words with the shop photo, steps, courier + call + chat, points line, scan QR, help,
grey loading shape, no-signal bar. Static check; the browser test is delivery/tests/ui_customer_c6.js."""
import re
import sys

root = __file__.rsplit('/tests/', 1)[0]
def read(p):
    try:
        return open(root + '/' + p, encoding='utf-8').read()
    except OSError:
        return None
bad = []
html = read('customer.html') or ''
js = read('js/customer-c6.js')
css = read('css/customer-c6.css')
for f, t in (('css/customer-c6.css', css), ('js/customer-c6.js', js)):
    if t is None:
        bad.append(f + ' is missing')
    elif len(t.encode('utf-8')) > 30000:
        bad.append(f + ' is over 30KB')
js = js or ''
css = css or ''
sheets = [m.group(1) for m in re.finditer(r'<link rel="stylesheet" href="(css/[^"?]+)', html)]
late = [c for c in sheets if re.match(r'css/customer-c\d+\.css$', c)]
if 'css/customer-c6.css' not in late or sheets[-len(late):] != late or late != sorted(late, key=lambda c: int(re.search(r'c(\d+)', c).group(1))):
    bad.append('customer-c6.css must load after the other customer-cN.css, last: ' + ','.join(sheets[-4:]))
if not re.search(r'<script src="js/customer-c6\.js\?v=\d+"', html):
    bad.append('customer.html must load js/customer-c6.js?v=N')
if 'customer-c6.css?v=' not in html:
    bad.append('customer-c6.css needs ?v=')
for need in ('id="track-map"', 'id="track-eta"', 'id="track-timeline"', 'id="track-courier-card"', 'id="track-chat-row"', 'id="track-cancel-row"', 'id="track-details"', 'id="track-package-card"'):
    if need not in html:
        bad.append('keep ' + need + ' (customer.js and customer-live-map.js write to it)')
track = html[html.find('id="view-track-order"'):html.find('id="view-package"')]
if re.search(r'Loading', track):
    bad.append('no Loading text on the Track screen')
for need in ('c6-status', 'c6-points', 'c6-offline', 'data-c6="qr"', 'data-c6="help"', 'c6-wait'):
    if need not in js and need not in track:
        bad.append('missing ' + need)
for need in ('openCourierQRScanner', 'openOrderIssue', 'loadLoyalty', 'renderTrackDetails'):
    if need not in js:
        bad.append('customer-c6.js must use the real ' + need)
if 'onclick=' in js or 'onclick=' in track:
    bad.append('no inline onclick')
if re.search(r'gradient\(', css):
    bad.append('no gradients in customer-c6.css')
if re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', css):
    bad.append('no font size under 13px in customer-c6.css')
for need in ('body.dark-theme', '.c6-wait', '.c6-offline', '#view-track-order'):
    if need not in css:
        bad.append('customer-c6.css needs ' + need)
if 'Math.random' in js:
    bad.append('no random data')
sw = read('sw.js') or ''
m = re.search(r"etel-v(\d+)", sw)
if not m or int(m.group(1)) < 428:
    bad.append('bump CACHE_NAME in sw.js to etel-v428 or higher')
if bad:
    print('FAIL customer C6:')
    for b in bad:
        print('  - ' + b)
    sys.exit(1)
print('customer C6 ok')
