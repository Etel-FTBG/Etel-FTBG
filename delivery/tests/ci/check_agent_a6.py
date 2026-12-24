"""A6 Agent Pay: delivery/agent/pay.js + agent-pay.css, 24 Dec 2026. ASCII only.
Guards: the Pay tab loads pay.js on demand and keeps the old list if it cannot load, the Ready to take card, the Telebirr number with a Change link, the next bonus
(from the real payable_at dates, nothing guessed), the rules line from the server rules, history with Soon / Sent, NO withdraw button and NO new server action
(nothing moves money here), no fee percent, new words in English and Amharic, versions bumped. Behaviour: delivery/tests/ui_agent_a6.js (by hand)."""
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


pay, css, app, html, sw = read('pay.js'), read('agent-pay.css'), read('app.js'), read('index.html'), read('sw.js')
for needle, why in (("t('home.available')", 'the Ready to take card'), ('P.count(', 'the money number'), ("t('me.telebirr')", 'the Telebirr number'), ('href="#/me"', 'the Change link'),
                    ("t('pay.next')", 'the next bonus row'), ("e.status === 'pending' && e.payable_at", 'the next bonus must come from the real payable_at dates'),
                    ("t('rules.a2', v)", 'the rules line from the server rules'), ("'pay.soon'", 'the Soon chip'), ("'pay.sent'", 'the Sent chip'), ("t('pay.ref')", 'the payout reference'),
                    ('data-act="retry"', 'the error retry button'), ("t('pay.empty')", 'the empty note'), ("t('home.owed'", 'the money-owed note')):
    need(pay, needle, 'pay.js: ' + why + ' is missing')
need(pay, 'window.ETELPay = { view: view }', 'pay.js: must expose ETELPay.view')
if re.search(r"api\('|fetch\(|data-act=\"(?!retry)", pay):
    bad.append('pay.js: no server call and no new button (only the retry button); the screen is read-only')
if re.search(r'withdraw|take my money|cash.?out', pay, re.I):
    bad.append('pay.js: no withdraw button yet (Dagi decides that later; money change)')
if re.search(r'\bfee\b|commission', pay, re.I):
    bad.append('pay.js: never show a fee')
for w in ('eval(', 'document.write'):
    if w in pay:
        bad.append('pay.js: must not use ' + w)
need(app, "sc.src = 'pay.js?v=", 'app.js: pay.js must be loaded on demand')
need(app, 'window.ETELPay.view()', 'app.js: vPay must use the new screen')
need(app, 'S.payFail', 'app.js: if pay.js cannot load, the old list must still show')
need(app, "(v === 'refs' || v === 'pay') && !S.data.refs", 'app.js: the Pay tab needs the referral dates for the next bonus')
need(app, 'count: count', 'app.js: ETELAP must share count()')
need(app, "api('fa_agent_payouts')", 'app.js: the history still comes from fa_agent_payouts')
for sel in ('.pv-card', '.pv-row', '.pv-it', '.pv-link', '.pv-note'):
    need(css, sel, 'agent-pay.css: ' + sel + ' is missing')
if 'gradient' in css or 'box-shadow' in css:
    bad.append('agent-pay.css: nothing decorative (no gradient, no shadow)')
if re.search(r'font-size:\s*(?:1[0-2]|[0-9])px', css):
    bad.append('agent-pay.css: no text under 13px')
if any(ord(c) > 127 for c in css + pay):
    bad.append('pay.js and agent-pay.css: ASCII only')
need(html, 'agent-pay.css?v=', 'index.html: agent-pay.css is not loaded')
if html.find('agent-pay.css') < html.find('agent-riders.css'):
    bad.append('index.html: agent-pay.css must load after agent-riders.css')
need(sw, 'agent-pay.css?v=', 'sw.js: agent-pay.css is not in the shell')
need(sw, 'pay.js?v=', 'sw.js: pay.js is not in the shell')
m = re.search(r"CACHE = 'etel-agent-v(\d+)'", sw)
if not m or int(m.group(1)) < 36:
    bad.append('sw.js: CACHE must be etel-agent-v36 or higher')
ma, ms = re.search(r'app\.js\?v=(\d+)', html), re.search(r'app\.js\?v=(\d+)', sw)
if not ma or not ms or ma.group(1) != ms.group(1) or int(ma.group(1)) < 31:
    bad.append('app.js version must be 31 or higher and the same in index.html and sw.js')
en = json.load(open(os.path.join(A, 'lang', 'en.json'), encoding='utf-8'))
am = json.load(open(os.path.join(A, 'lang', 'am.json'), encoding='utf-8'))
for k in ('pay.change', 'pay.history', 'pay.next', 'pay.soon', 'pay.state_more', 'pay.state_ok', 'pay.state_zero'):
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
print('OK: Agent A6 Pay is wired')
