#!/usr/bin/env python3
"""Courier app K9 (Waiting for approval + documents): code guard. The real proof is tests/ui_courier_k9.js (run by hand, Playwright). No server change.
Fails on the old code: no courier-k9 files, the waiting card / documents form / fix banner not restyled, no documents list with OK / Fix, the real form and buttons replaced
instead of re-dressed, a new server call, rules not limited to phones."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
css, js, sw = rd('css/courier-k9.css'), rd('js/courier-k9.js'), rd('sw.js')
for page in ('courier/index.html', 'courier/courier-index.html'):
    t = rd(page)
    need('courier-k9.css?v=1' in t and 'courier-k9.js?v=1' in t, page + ' must load courier-k9.css and courier-k9.js')
    need(t.index('courier-k8.js') < t.index('courier-k9.js'), page + ': courier-k9 must load after courier-k8')
    need(t.index('courier-approval.js') < t.index('courier-k9.js'), page + ': courier-k9 must load after courier-approval')
    need('courier-docs.js' not in t or t.index('courier-docs.js') < t.index('courier-k9.js'), page + ': courier-k9 must load after courier-docs when the page has it')
for s in ('cap-box', 'cap-title', 'cdx-cap', 'data-cdx-open', 'k9-docs', 'k9-fixbox', 'courier_docs_get', 'Almost ready', 'Fix my documents', 'Send my documents', 'Change my documents', "'Fix'", "'Needed'"):
    need(s in js, 'courier-k9.js: ' + s)
need(not re.search(r"action=(?!courier_docs_get)", js) and 'courier_docs_save' not in js, 'courier-k9.js may only ask the existing courier_docs_get')
need('k9-gold' in js and 'cap-again' in js, 'courier-k9.js: on a page without the documents script Check again becomes the one main button')
need('.click()' not in js and 'addEventListener(\'click\'' not in js, 'courier-k9.js must not replace the real buttons: it only re-dresses them')
need('confirm(' not in js and 'onclick=' not in js, 'no confirm() and no inline handlers')
need('@media (max-width: 899px)' in css and css.count('html[data-k9]') > 30, 'courier-k9.css: phones only, rules start with html[data-k9]')
for s in ('#cap-box', '#cdx', '#cdf', '.cdf-up', '.cdf-go', '.k9-fixbox', '.k9-list'):
    need(s in css, 'courier-k9.css must style ' + s)
need(not re.search(r'gradient|glow', css), 'courier-k9.css: no gradient or glow')
for n, t in (('courier-k9.css', css), ('courier-k9.js', js)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
    need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), n + ': nothing under 13px')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 452, 'sw.js CACHE_NAME must be etel-v452 or newer')
if bad:
    print('FAIL check_courier_k9'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_courier_k9')
