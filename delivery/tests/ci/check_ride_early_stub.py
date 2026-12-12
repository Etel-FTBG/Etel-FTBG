"""Audit I2: ride/index.html must load js/ride-early-stub.js BEFORE any other script, and the stub must queue the tap
(defines window.switchRideTab as a stub and replays on etel:bundle-ready). The tab buttons use inline onclick."""
import re, sys, os
R = os.path.join(os.path.dirname(__file__), '..', '..')
html = open(os.path.join(R, 'ride', 'index.html'), encoding='utf-8').read()
js = open(os.path.join(R, 'js', 'ride-early-stub.js'), encoding='utf-8').read()
bad = []
scripts = re.findall(r'<script[^>]*\ssrc="([^"]+)"', html)
if not scripts or not scripts[0].startswith('../js/etel-host-base.js'):
    bad.append('first script should stay etel-host-base.js')
names = [s.split('?')[0] for s in scripts]
if '../js/ride-early-stub.js' not in names:
    bad.append('ride/index.html does not load ride-early-stub.js')
elif names.index('../js/ride-early-stub.js') > 3:
    bad.append('ride-early-stub.js must load right at the top (before ride-theme.js)')
for need in ('window.switchRideTab = stub', 'etel:bundle-ready', '__etelEarlyStub'):
    if need not in js:
        bad.append('ride-early-stub.js lost: ' + need)
if any(ord(c) > 127 for c in js):
    bad.append('ride-early-stub.js should be ASCII')
if bad:
    print('FAIL:\n' + '\n'.join(bad)); sys.exit(1)
print('ok')
