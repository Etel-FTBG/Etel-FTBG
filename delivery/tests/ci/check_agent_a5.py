"""A5 Agent My riders: delivery/agent/riders.js + agent-riders.css + the read-only progress in fa_agent_referrals, 24 Dec 2026. ASCII only.
Guards: the Riders tab loads riders.js on demand and keeps the old list if it cannot load, search + the three filters + progress bar ("2 of 3 trips"),
days left and the bonus from the rules, NO fee percent and no new action, the server addition is read-only (no INSERT, UPDATE or DELETE, no money),
new words in English and Amharic, versions bumped. Behaviour: delivery/tests/ui_agent_a5.js (browser) and delivery/tests/agents/backend_riders.php (database), by hand."""
import json
import os
import re

ROOT = __file__.rsplit('/delivery/tests/', 1)[0]
D = os.path.join(ROOT, 'delivery')
bad = []


def read(rel):
    p = os.path.join(D, rel)
    if not os.path.exists(p):
        bad.append('missing file: delivery/' + rel)
        return ''
    return open(p, encoding='utf-8', errors='replace').read()


def need(txt, needle, why):
    if needle not in txt:
        bad.append(why)


rd, css, app, html, sw = read('agent/riders.js'), read('agent/agent-riders.css'), read('agent/app.js'), read('agent/index.html'), read('agent/sw.js')
lib, ctl = read('api/lib/fa_riders.php'), read('api/controllers/FieldAgentController.php')

# --- the screen
for needle, why in (('data-act="rd-f-', 'the three filters'), ('role="progressbar"', 'the progress bar'), ("t('rd.trips'", '"2 of 3 trips"'), ("t('rd.days'", 'days left'),
                    ("t('rd.bonus'", 'the bonus line'), ('rules().bonus_repeat', 'the bonus must come from the server rules'), ('name="rq"', 'the search field'),
                    ("t('rd.none'", 'the no-match note'), ('data-act="retry"', 'the error retry button'), ("t('refs.empty'", 'the empty note'), ('earn(', 'the earnings lines')):
    need(rd, needle, 'riders.js: ' + why + ' is missing')
need(rd, 'window.ETELRiders = { view: view, act: act }', 'riders.js: must expose ETELRiders.view and act')
for w in ('innerHTML = ' + "'", 'eval(', 'document.write'):
    if w in rd:
        bad.append('riders.js: must not use ' + w)
if re.search(r"api\('", rd) or 'fetch(' in rd:
    bad.append('riders.js: must not call the server itself (app.js loads the list)')
if re.search(r'\bfee\b|commission', rd, re.I):
    bad.append('riders.js: never show a fee')
need(app, "sc.src = 'riders.js?v=", 'app.js: riders.js must be loaded on demand')
need(app, 'window.ETELRiders.view()', 'app.js: vRefs must use the new screen')
need(app, 'S.ridersFail', 'app.js: if riders.js cannot load, the old list must still show')
need(app, "act.indexOf('rd-') === 0 && window.ETELRiders", 'app.js: the rd- actions must reach riders.js')
need(app, "api('fa_agent_referrals')", 'app.js: the list still comes from fa_agent_referrals')
# --- css
for sel in ('.rdv', '.rd-chip', '.rd-bar', '.rd-row', '.rd-bonus'):
    need(css, sel, 'agent-riders.css: ' + sel + ' is missing')
if 'gradient' in css or 'box-shadow' in css:
    bad.append('agent-riders.css: nothing decorative (no gradient, no shadow)')
if re.search(r'font-size:\s*(?:1[0-2]|[0-9])px', css):
    bad.append('agent-riders.css: no text under 13px')
if any(ord(c) > 127 for c in css + rd):
    bad.append('riders.js and agent-riders.css: ASCII only')
# --- the server: read-only
need(lib, 'function fa_riders_progress(', 'fa_riders.php: fa_riders_progress is missing')
if re.search(r'\b(INSERT|UPDATE|DELETE|REPLACE)\b', lib):
    bad.append('fa_riders.php: must be read-only (no INSERT, UPDATE, DELETE)')
need(lib, 'LIMIT 20', 'fa_riders.php: the list must stay bounded (20 riders)')
need(lib, 'fa_ride_qualifies($pdo, $ride)', 'fa_riders.php: only trips that really count may be counted')
need(ctl, "require_once __DIR__ . '/../lib/fa_riders.php'", 'FieldAgentController.php: fa_riders.php is not loaded')
need(ctl, 'fa_riders_progress($pdo', 'FieldAgentController.php: fa_agent_referrals must add the progress')
need(ctl, "'progress' => isset($prog[intval($r['id'])])", 'FieldAgentController.php: each rider must carry progress (or null)')
if any(ord(c) > 127 for c in lib + ctl):
    bad.append('PHP files must be ASCII only')
if len(ctl.encode()) > 30000:
    bad.append('FieldAgentController.php is over about 30KB')
# --- files, versions
need(html, 'agent-riders.css?v=', 'index.html: agent-riders.css is not loaded')
if html.find('agent-riders.css') < html.find('agent-book.css'):
    bad.append('index.html: agent-riders.css must load after agent-book.css')
need(sw, 'agent-riders.css?v=', 'sw.js: agent-riders.css is not in the shell')
need(sw, 'riders.js?v=', 'sw.js: riders.js is not in the shell')
m = re.search(r"CACHE = 'etel-agent-v(\d+)'", sw)
if not m or int(m.group(1)) < 35:
    bad.append('sw.js: CACHE must be etel-agent-v35 or higher')
ma, ms = re.search(r'app\.js\?v=(\d+)', html), re.search(r'app\.js\?v=(\d+)', sw)
if not ma or not ms or ma.group(1) != ms.group(1) or int(ma.group(1)) < 30:
    bad.append('app.js version must be 30 or higher and the same in index.html and sw.js')
# --- words
en = json.load(open(os.path.join(D, 'agent', 'lang', 'en.json'), encoding='utf-8'))
am = json.load(open(os.path.join(D, 'agent', 'lang', 'am.json'), encoding='utf-8'))
for k in ('rd.bonus', 'rd.count', 'rd.count1', 'rd.days', 'rd.f_all', 'rd.f_close', 'rd.f_paid', 'rd.filter', 'rd.lastday', 'rd.none', 'rd.search', 'rd.trips'):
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
print('OK: Agent A5 My riders is wired')
