"""A8 Agent application timeline: delivery/agent/wait.js + agent-wait.css, 24 Dec 2026. ASCII only.
Guards: a waiting or not-approved application shows a timeline (sent, EtelID and age, ETEL is checking, your code) built only from what the server says
(status, age_verified, program_enabled), no promised time, "Check again" and "Ask ETEL on Telegram", Sign out stays, ONE gold button, red only for not approved,
a paused account and a failed load keep the plain card, no new server action, words in English and Amharic, versions bumped.
Behaviour: delivery/tests/ui_agent_a8.js (browser, by hand)."""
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


wj, css, app, html, sw = read('wait.js'), read('agent-wait.css'), read('app.js'), read('index.html'), read('sw.js')
for needle, why in (("t('tl.sent')", 'step 1 Application sent'), ("t('tl.id')", 'step 2 EtelID and age'), ("t('tl.check')", 'step 3 ETEL is checking'), ("t('tl.code')", 'step 4 Your agent code'),
                    ("t('tl.decision')", 'the not-approved step title'), ('a.age_verified', 'the EtelID and age step must come from age_verified'), ('S.me.program_enabled === false', 'the programme-not-open state'),
                    ('data-act="retry"', 'Check again'), ('https://t.me/etelsupport', 'Ask ETEL on Telegram'), ('data-act="signout"', 'Sign out'), ("t('tl.ask')", 'the Telegram label'), ("t('tl.again')", 'the Check again label')):
    need(wj, needle, 'wait.js: ' + why + ' is missing')
need(wj, 'window.ETELWait = { view: view }', 'wait.js: must expose ETELWait.view')
if "(rej ? ' primary' : '')" not in wj or "(rej ? '' : ' primary')" not in wj:
    bad.append('wait.js: exactly one of the two buttons is gold at a time (Check again while waiting, Telegram when not approved)')
if re.search(r"api\('|fetch\(", wj):
    bad.append('wait.js: no server call (app.js asks the server)')
if re.search(r'\d\s*%|\bfee\b|commission|\b\d+\s*(hours?|days?)\b', wj, re.I):
    bad.append('wait.js: no percent, no fee and no promised time')
for w in ('eval(', 'document.write'):
    if w in wj:
        bad.append('wait.js: must not use ' + w)
i = app.find('function vWait()')
vw = app[i:app.find('function count(', i)] if i >= 0 else ''
for needle, why in (("sc.src = 'wait.js?v=", 'wait.js must be loaded on demand'), ("S.me.agent.status !== 'suspended'", 'a paused account keeps the plain card'), ('window.ETELWait.view()', 'vWait must use the timeline'),
                    ('S.waitFail', 'a failed load must keep the plain card'), ("t(off ? 'st.off.t'", 'the plain card must still exist as the fallback'), ("'st.' + key + '.t'", 'the plain card titles')):
    need(app + vw, needle, 'app.js: ' + why)
need(app, 'plain: plain', 'app.js: ETELAP must share plain()')
for sel in ('.tl-list', '.tl-s', '.tl-dot', '.tl-s.done', '.tl-s.now', '.tl-s.bad', '.tl-acts'):
    need(css, sel, 'agent-wait.css: ' + sel + ' is missing')
if 'gradient' in css or 'box-shadow' in css:
    bad.append('agent-wait.css: nothing decorative')
if re.search(r'font-size:\s*(?:1[0-2]|[0-9])px', css):
    bad.append('agent-wait.css: no text under 13px')
if any(ord(c) > 127 for c in css + wj):
    bad.append('wait.js and agent-wait.css: ASCII only')
need(html, 'agent-wait.css?v=', 'index.html: agent-wait.css is not loaded')
need(sw, 'agent-wait.css?v=', 'sw.js: agent-wait.css is not in the shell')
need(sw, 'wait.js?v=', 'sw.js: wait.js is not in the shell')
m = re.search(r"CACHE = 'etel-agent-v(\d+)'", sw)
if not m or int(m.group(1)) < 38:
    bad.append('sw.js: CACHE must be etel-agent-v38 or higher')
ma, ms = re.search(r'app\.js\?v=(\d+)', html), re.search(r'app\.js\?v=(\d+)', sw)
if not ma or not ms or ma.group(1) != ms.group(1) or int(ma.group(1)) < 33:
    bad.append('app.js version must be 33 or higher and the same in index.html and sw.js')
en = json.load(open(os.path.join(A, 'lang', 'en.json'), encoding='utf-8'))
am = json.load(open(os.path.join(A, 'lang', 'am.json'), encoding='utf-8'))
keys = ['tl.again', 'tl.ask', 'tl.check', 'tl.check_x', 'tl.code', 'tl.code_x', 'tl.decision', 'tl.done', 'tl.id', 'tl.id_bad', 'tl.id_now', 'tl.id_x', 'tl.next', 'tl.no', 'tl.no_x', 'tl.now', 'tl.sent', 'tl.sent_x']
for k in keys:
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
print('OK: Agent A8 application timeline is wired')
