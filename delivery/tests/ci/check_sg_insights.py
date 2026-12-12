#!/usr/bin/env python3
"""Guard for the Service Giver Reviews, Sales report and QR scanner screens (STEP 7). Reads the code only; the real proof is the browser test ui_sginsights.js.
Checks: no emoji or gradient in the three pages, QR page has exactly one gold button (Start Camera & Scan), the scan type is a pressed-state pair, the QR script has
no emoji messages, the new js has loading / empty / error with "Try again" / offline, tag words have no emoji, css rules (44px, no gradient/glow, no text under 13px),
files under 30KB, linked with ?v=, sw bumped."""
import os, re, sys
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    try:
        return open(os.path.join(root, p), encoding='utf-8').read()
    except OSError:
        return None
bad = []
html, js, css, qr, sw, i18n = (rd('servicegiver.html'), rd('js/servicegiver-insights.js'), rd('css/servicegiver-insights.css'), rd('js/servicegiver-qr.js'), rd('sw.js'), rd('js/servicegiver-i18n.js') or '')
EMO = re.compile('[\U0001F300-\U0001FAFF☀-➿⬜✅✏⛔❌⚡]')
if css is None:
    bad.append('css/servicegiver-insights.css: missing')
else:
    if len(css.encode()) > 30000: bad.append('insights css: over 30KB')
    for s in ('min-height: 44px', 'var(--sgf-acc)', '.sgi-state', '.sgi-retry', '.sgi-rv', '#page-qr-scanner'):
        if s not in css: bad.append('insights css: missing ' + s)
    if re.search(r'gradient\(', css): bad.append('insights css: gradient')
    if re.search(r'box-shadow:[^;]*\d+px [^;]*rgba\(212', css): bad.append('insights css: gold glow')
    if re.search(r'font-size:\s*(?:[0-9]|1[0-2])(?:\.\d+)?px\s*[;!}]', css): bad.append('insights css: text under 13px')
if js is None:
    bad.append('js/servicegiver-insights.js: missing')
else:
    if len(js.encode()) > 30000: bad.append('insights js: over 30KB')
    for s in ('sg_reviews', 'loadSalesReport', 'Try again', 'navigator.onLine', "state(body, 'load'", "'empty'", 'esc(', 'sgi-best'):
        if s not in js: bad.append('insights js: missing ' + s)
    if EMO.search(js): bad.append('insights js: emoji')
if qr is None: bad.append('js/servicegiver-qr.js: missing')
else:
    if EMO.search(qr): bad.append('servicegiver-qr.js: emoji in messages')
    if 'aria-pressed' not in qr: bad.append('servicegiver-qr.js: scan type must set aria-pressed')
if html:
    for pid, nxt in (('page-qr-scanner', '<!-- ANALYTICS -->'), ('page-analytics', '<!-- REVIEWS -->'), ('page-reviews', '<!-- PAYMENTS -->')):
        m = re.search(r'<div id="%s".*?%s' % (pid, re.escape(nxt)), html, re.S)
        seg = m.group(0) if m else ''
        if not seg: bad.append(pid + ' not found'); continue
        if EMO.search(seg): bad.append(pid + ': emoji')
        if 'gradient' in seg: bad.append(pid + ': gradient')
        want = 1 if pid == 'page-qr-scanner' else 0
        if len(re.findall(r'btn btn-primary', seg)) != want: bad.append('%s: expected %d btn-primary' % (pid, want))
    for need in ('css/servicegiver-insights.css?v=', 'js/servicegiver-insights.js?v='):
        if need not in html: bad.append('servicegiver.html: ' + need + ' not linked')
for k in ('sg_qr_pickup', 'sg_qr_delivery', 'sg_qr_start', 'sg_tag_fast_delivery', 'sg_tag_great_taste', 'sg_tag_well_packed', 'sg_tag_friendly_courier', 'sg_tag_good_value', 'sg_tag_late', 'sg_tag_cold', 'sg_tag_wrong_item'):
    for m in re.finditer(k + r": '([^']*)'", i18n):
        if EMO.search(m.group(1)): bad.append('servicegiver-i18n.js: ' + k + ' has emoji')
if sw:
    m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
    if not m or int(m.group(1)) < 387: bad.append('sw.js: CACHE_NAME must be etel-v387 or newer')
print('check_sg_insights: ' + ('FAIL\n  ' + '\n  '.join(bad) if bad else 'ok'))
sys.exit(1 if bad else 0)
