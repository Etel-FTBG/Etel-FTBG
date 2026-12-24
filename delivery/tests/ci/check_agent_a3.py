"""A3 Agent My code: delivery/agent/agent-code.css + the My code screen in app.js, 24 Dec 2026. ASCII only.
Guards: every action stays (copy, share, saveqr, the card, the badge), the Etel E sits in the middle of the QR and is small enough for error repair
(level M repairs 15%, the mark is under 5%), Share is the ONE gold button, no gold frame, new words in English and Amharic, versions bumped.
Behaviour (a real QR reader decodes the screen, the saved picture and many codes): delivery/tests/ui_agent_a3.js (by hand)."""
import json
import os
import re

ROOT = __file__.rsplit('/delivery/tests/', 1)[0]
A = os.path.join(ROOT, 'delivery', 'agent')
bad = []


def read(rel):
    p = os.path.join(A, rel)
    if not os.path.exists(p):
        bad.append('missing file: delivery/agent/' + rel)
        return ''
    return open(p, encoding='utf-8', errors='replace').read()


def need(txt, needle, why):
    if needle not in txt:
        bad.append(why)


app, css, html, sw = read('app.js'), read('agent-code.css'), read('index.html'), read('sw.js')
i = app.find('function vCode()')
code = app[i:app.find('function vBadge()')] if i >= 0 else ''
if not code:
    bad.append('app.js: vCode is missing')
for act in ('share', 'copy', 'saveqr'):
    need(code, 'data-act="%s"' % act, 'app.js: the My code button %s is gone' % act)
need(code, "row('#/card'", 'app.js: the A6 card row is gone')
need(code, "row('#/badge'", 'app.js: the badge row is gone')
need(code, 'qrSvg(true)', 'app.js: the QR on My code must carry the Etel E')
need(code, 'id="cd"', 'app.js: the big code (#cd) is gone')
need(code, 'cdv-code', 'app.js: the code must use the new big style')
if code.count('btn primary') != 1:
    bad.append('app.js: exactly ONE gold button on My code (Share)')

if not re.search(r'btn primary" data-act="share"', code):
    bad.append('app.js: the gold button must be Share')
need(app, 'function eMark(', 'app.js: the E mark is missing')
need(app, 'Math.round(size * 0.19)', 'app.js: the E mark must stay about 19% of the QR width (3.6% of the squares)')
need(app, 'qrOn(x2, 0, 0, 800, 48, true)', 'app.js: the saved QR picture must carry the E too')
need(app, 'cdv-e', 'app.js: the E group is missing')
for w in ('fa_agent_', 'fetch('):
    if w in code:
        bad.append('app.js: My code must not call the server (%s)' % w)
if re.search(r'\b\d+\s*%', code):
    bad.append('app.js: never show a percent on My code')
# QR level M must stay (the E needs the repair margin)
qr = read('qr.js')
need(qr, 'error correction level M', 'qr.js: the QR must stay at error level M')
# css
for sel in ('.cdv{', '.cdv-qr', '.cdv-code', '.cdv-row'):
    need(css, sel, 'agent-code.css: ' + sel + ' is missing')
if 'gradient' in css or re.search(r'box-shadow:[^;]*(246|F6C22B|B8860B)', css, re.I):
    bad.append('agent-code.css: no gradient and no gold frame or glow')
if re.search(r'font-size:\s*(?:1[0-2]|[0-9])px', css):
    bad.append('agent-code.css: no text under 13px')
if any(ord(c) > 127 for c in css):
    bad.append('agent-code.css: ASCII only')
# files, versions
need(html, 'agent-code.css?v=', 'index.html: agent-code.css is not loaded')
if html.find('agent-code.css') < html.find('agent-book.css'):
    bad.append('index.html: agent-code.css must load after agent-book.css')
need(sw, 'agent-code.css?v=', 'sw.js: agent-code.css is not in the shell')
m = re.search(r"CACHE = 'etel-agent-v(\d+)'", sw)
if not m or int(m.group(1)) < 34:
    bad.append('sw.js: CACHE must be etel-agent-v34 or higher')
ma, ms = re.search(r'app\.js\?v=(\d+)', html), re.search(r'app\.js\?v=(\d+)', sw)
if not ma or not ms or ma.group(1) != ms.group(1) or int(ma.group(1)) < 29:
    bad.append('app.js version must be 29 or higher and the same in index.html and sw.js')
# words, both languages
en = json.load(open(os.path.join(A, 'lang', 'en.json'), encoding='utf-8'))
am = json.load(open(os.path.join(A, 'lang', 'am.json'), encoding='utf-8'))
for k in ('code.your', 'code.print_sub'):
    if k not in en:
        bad.append('en.json: ' + k)
    if k not in am:
        bad.append('am.json: ' + k)
    elif not re.search('[\u1200-\u137f]', am[k]):
        bad.append('am.json: ' + k + ' must be Amharic')
if sorted(set(en) ^ set(am)):
    bad.append('en.json and am.json keys differ: %s' % sorted(set(en) ^ set(am))[:5])

if bad:
    print('FAIL: %d problem(s)' % len(bad))
    for b in bad:
        print('  - ' + b)
    raise SystemExit(1)
print('OK: Agent A3 My code is wired')
