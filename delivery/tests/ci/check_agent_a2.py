"""A2 Agent Home: delivery/agent/, 20 Dec 2026. ASCII only.
Guards: the wallet card comes first (Ready to take, money in gold), four big actions with ONE gold button (Show my QR), Today in one line,
Bonus is close, NO charts on Home (they are under See numbers: a new #/numbers page), no new money action (the card button only opens Pay),
Amharic and English in step, versions bumped. Behaviour: delivery/tests/ui_agent_a2.js (by hand)."""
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


js, css, html, sw = read('app.js'), read('agent-home.css'), read('index.html'), read('sw.js')
i = js.find('function vHome()')
j = js.find('/* Today\'s numbers on Home')
home = js[i:j] if 0 <= i < j else ''
if not home:
    bad.append('app.js: vHome not found')

# --- Home content and order
order = [home.find(x) for x in ('hm-wallet', 'hm-acts', 'hm-today', 'hm-box')]
if -1 in order or order != sorted(order):
    bad.append('vHome: order must be wallet, actions, Today, Bonus is close')
need(home, "t('home.available')", 'vHome: "Ready to take" label is missing')
need(home, "count(Math.max(0, b.available))", 'vHome: the big number must be the money ready to take (never below 0)')
need(home, 'href="#/pay"', 'vHome: the card button must open Pay (no new money action)')
for href in ('#/code', '#/book', '#/partners', '#/badge'):
    need(home, 'href="' + href + '"', 'vHome: action ' + href + ' is missing')
if home.count('hm-act main') + home.count("' main'") < 1:
    bad.append('vHome: Show my QR must be the gold (main) action')
for word in ('ds-svg', 'id="dash"', 'mountDash', 'ETELDash'):
    if word in home:
        bad.append('vHome must not have charts: found ' + word)
need(home, 'href="#/numbers"', 'vHome: See numbers link is missing')
need(home, 'hm-bar', 'vHome: the Bonus is close bar is missing')
need(js, "'numbers'", 'app.js: the numbers route is missing')
need(js, 'function vNumbers()', 'app.js: the numbers page is missing')
need(js, "api('fa_agent_dashboard', { days: 30 })", 'app.js: Home must read Today from fa_agent_dashboard (read only)')
need(js, "S.view === 'numbers') mountDash()", 'app.js: the charts must be mounted on the numbers page')
need(js, "S.view === 'numbers' ? 'home'", 'app.js: the Home tab must stay marked on the numbers page')
for m0 in re.finditer(r"api\('(fa_[a-z_]+)'", js):
    if m0.group(1) not in ('fa_agent_me', 'fa_agent_referrals', 'fa_agent_payouts', 'fa_agent_update_profile', 'fa_agent_notifications', 'fa_agent_notifications_read', 'fa_agent_apply', 'fa_agent_dashboard'):
        bad.append('app.js: an unknown or new action must not be added in A2: ' + m0.group(1))
for word in ('request_payout', 'withdraw', 'fa_agent_cashout'):
    if word in js:
        bad.append('app.js: a new money action must not be added in A2: ' + word)
# every old feature is still on Home
for word in ('home.verified', "tierCard(m.tier_progress)", 'home.no_role', 'home.owed', 'home.pending_hint'):
    need(home, word, 'vHome lost a feature: ' + word)

# --- css
need(css, '#061230', 'agent-home.css: navy wallet card is missing')
need(css, '#F6C22B', 'agent-home.css: gold is missing')
if 'gradient' in css.lower():
    bad.append('agent-home.css must have no gradient')
for m in re.finditer(r'font:\s*(?:\d{3}\s+)?(\d+(?:\.\d+)?)px', css):
    if float(m.group(1)) < 13:
        bad.append('agent-home.css: text under 13px')
if any(ord(c) > 127 for c in css):
    bad.append('agent-home.css: ASCII only')
need(html, 'agent-home.css?v=', 'index.html: agent-home.css is not loaded')
if html.find('agent-home.css') < html.find('agent-frame.css'):
    bad.append('index.html: agent-home.css must load AFTER agent-frame.css')
need(sw, 'agent-home.css', 'sw.js: the new css is not in the offline list')

# --- words
en = json.loads(read('lang/en.json') or '{}')
am = json.loads(read('lang/am.json') or '{}')
if set(en) != set(am):
    bad.append('lang: en and am must have the same keys: ' + ', '.join(sorted(set(en) ^ set(am))[:6]))
for k in ('hm.payouts', 'hm.act_qr', 'hm.act_book', 'hm.act_partner', 'hm.numbers', 'hm.bookings', 'hm.earned', 'hm.bonus_close', 'hm.all_riders', 'hm.trips_of'):
    if k not in en or k not in am:
        bad.append('lang: missing ' + k)
    elif not re.search(r'[\u1200-\u137F]', am[k]) and k != 'hm.act_qr':
        bad.append('lang/am.json: ' + k + ' must be in Amharic')

# --- versions: the offline list and the page agree
m = re.search(r"var CACHE = 'etel-agent-v(\d+)'", sw)
if not m or int(m.group(1)) < 31:
    bad.append('sw.js: CACHE must be etel-agent-v31 or higher')
for name, low in (('app.js', 26), ('agent-home.css', 1)):
    m2 = re.search(re.escape(name) + r'\?v=(\d+)', html)
    m3 = re.search(re.escape(name) + r'\?v=(\d+)', sw)
    if not m2 or int(m2.group(1)) < low:
        bad.append('index.html: bump %s to v%d or higher' % (name, low))
    if not m3 or (m2 and m2.group(1) != m3.group(1)):
        bad.append('sw.js: the offline list must use the same %s version as index.html' % name)

if bad:
    print('FAIL: %d problem(s)' % len(bad))
    for b in bad:
        print('  - ' + b)
    raise SystemExit(1)
print('OK: Agent A2 Home is wired')
