#!/usr/bin/env python3
"""Guard for the Service Giver Money screen (STEP 5). Reads the code only; the real proof is the browser test ui_sgmoney.js
and the integration smoke tests/sg_financial_smoke.py.
Checks: the screen says Money (not Payment Management), no emoji, no word fee/commission, no percent sign in the new js,
states (loading, error with Try again, offline, empty), period buttons, css rules (44px, no gradient/glow, no text under 13px),
files under 30KB, linked with ?v=, sw bumped."""
import os, re, sys
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    try:
        return open(os.path.join(root, p), encoding='utf-8').read()
    except OSError:
        return None
bad = []
html, js, css, sw = rd('servicegiver.html'), rd('js/servicegiver-money.js'), rd('css/servicegiver-money.css'), rd('sw.js')
EMO = re.compile('[\U0001F300-\U0001FAFF☀-➿⬜✅✏]')
if css is None:
    bad.append('css/servicegiver-money.css: missing')
else:
    if len(css.encode()) > 30000: bad.append('money css: over 30KB')
    for s in ('min-height: 44px', 'var(--sgf-acc)', '.sgy-range', '.sgy-state', '.sgy-oldpay'):
        if s not in css: bad.append('money css: missing ' + s)
    if re.search(r'gradient\(', css): bad.append('money css: gradient')
    if re.search(r'box-shadow:[^;]*\d+px [^;]*rgba\(212', css): bad.append('money css: gold glow')
    if re.search(r'font-size:\s*(?:[0-9]|1[0-2])(?:\.\d+)?px\s*[;!}]', css): bad.append('money css: text under 13px')
if js is None:
    bad.append('js/servicegiver-money.js: missing')
else:
    if len(js.encode()) > 30000: bad.append('money js: over 30KB')
    for s in ('sg_financial_report', 'Try again', 'navigator.onLine', 'sgy-range', "state('load'", 'No payments in this period yet'):
        if s not in js: bad.append('money js: missing ' + s)
    if EMO.search(js): bad.append('money js: emoji')
    if '%' in js: bad.append('money js: percent sign (never show a fee percent)')
    if re.search(r'\b(fee|commission)', js, re.I): bad.append('money js: word fee / commission')
if html:
    m = re.search(r'<div id="page-payments".*?<!-- SERVICES', html, re.S)
    seg = m.group(0) if m else ''
    if not seg: bad.append('page-payments not found')
    if EMO.search(seg): bad.append('page-payments: emoji')
    if re.search(r'commission|Payment Management', seg, re.I): bad.append('page-payments: old words (commission / Payment Management)')
    if 'btn-primary' in seg: bad.append('page-payments: no gold button on this screen')
    if 'css/servicegiver-money.css?v=' not in html: bad.append('servicegiver.html: money css not linked with ?v=')
    if 'js/servicegiver-money.js?v=' not in html: bad.append('servicegiver.html: money js not linked with ?v=')
i18n = rd('js/servicegiver-i18n.js') or ''
for k in ('sg_pay_title', 'sg_pay_sub', 'sg_fin_title', 'sg_pm_title'):
    for m in re.finditer(k + r": '([^']*)'", i18n):
        if EMO.search(m.group(1)) or re.search(r'commission', m.group(1), re.I): bad.append('servicegiver-i18n.js: ' + k + ' has emoji or commission')
if sw:
    m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
    if not m or int(m.group(1)) < 385: bad.append('sw.js: CACHE_NAME must be etel-v385 or newer')
print('check_sg_money: ' + ('FAIL\n  ' + '\n  '.join(bad) if bad else 'ok'))
sys.exit(1 if bad else 0)
