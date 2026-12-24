"""A1 Agent sign-in and frame: delivery/agent/, 20 Dec 2026. ASCII only.
Guards: the new sign-in markup (navy top, Agent badge, +251 chip, one gold button, no SMS, no Keep me signed in), the sign-in call is
unchanged (etelid_login, no spaces in the number), the tab order Home / Riders / My code / Pay / Me with a gold centre tab, round top-bar
buttons, the palette file loaded last, Amharic and English in step, versions bumped. Behaviour: delivery/tests/ui_agent_a1.js (by hand)."""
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


js, css, frame, html, sw = read('app.js'), read('app.css'), read('agent-frame.css'), read('index.html'), read('sw.js')

# --- sign-in
need(js, 'class="sl"', 'app.js: the new sign-in page (.sl) is missing')
need(js, 'sl-badge', 'app.js: the Agent badge is missing')
need(js, "t('login.badge')", 'app.js: the badge text is not translated')
need(js, 'id="slpre"', 'app.js: the +251 chip is missing')
need(js, 'sl-flag', 'app.js: the flag in the phone field is missing')
need(js, "api('etelid_login'", 'app.js: the sign-in call must stay etelid_login')
need(js, "ident = f.ident.value.replace(/\\s/g, '')", 'app.js: the number must be sent without spaces')
need(js, "name=\"totp\"", 'app.js: the old code field stays as the fallback when the code screen is not loaded')
need(js, 'window.Etel2FA.ask(r.j.message)', 'app.js: the two-step code must use the one 6-box screen (Etel2FA.ask)')
need(js, 'S.ident = ident', 'app.js: a wrong password must keep the phone that was typed')
need(js, 'class="sl-go" type="submit" id="lb"', 'app.js: the one main button is missing')
for old in ('lg-card', 'lg-hero', 'lg-halo', 'lg-shine', 'lg-trust', 'lg-alt'):
    if old in js or old in css:
        bad.append('the old sign-in class %s is still there' % old)
i = js.find('function vLogin()')
j = js.find('function vLimited()')
seg = js[i:j] if 0 <= i < j else ''
for word in ('sms', 'keep me', 'remember'):
    if word in seg.lower():
        bad.append('vLogin must not have "%s" (decided: password only)' % word)
if seg.count('class="sl-go"') != 1:
    bad.append('vLogin: exactly ONE main button')

# --- frame
need(js, "['home', 'home', 'nav.home'], ['refs', 'users', 'nav.refs'], ['code', 'qr', 'nav.code'], ['pay', 'wallet', 'nav.pay'], ['me', 'user', 'nav.me']", 'app.js: tab order must be Home, Riders, My code, Pay, Me')
need(js, 'class="midi"', 'app.js: the centre tab circle is missing')
need(js, 'ib rnd', 'app.js: the top-bar buttons must be round (.ib.rnd)')
need(frame, '.nav a.mid .midi', 'agent-frame.css: the centre tab style is missing')
need(frame, '#F6C22B', 'agent-frame.css: gold #F6C22B is missing')
need(frame, '#061230', 'agent-frame.css: navy #061230 is missing')
need(frame, '--page:#0D0F14', 'agent-frame.css: the carbon palette is missing')
if 'gradient' in frame.lower():
    bad.append('agent-frame.css must have no gradient')
for m in re.finditer(r'font(?:-size)?:[^;}]*?(\d+(?:\.\d+)?)px', frame):
    if float(m.group(1)) < 13 and 'font:' in m.group(0) and re.search(r'font:\s*(?:\d{3}\s+)?' + re.escape(m.group(1)) + 'px', m.group(0)):
        bad.append('agent-frame.css: text under 13px')
if 'Cormorant' in frame or 'Syne' in frame:
    bad.append('agent-frame.css: wrong font')
if any(ord(c) > 127 for c in frame):
    bad.append('agent-frame.css: ASCII only')
need(html, 'agent-frame.css?v=', 'index.html: agent-frame.css is not loaded')
if html.find('agent-frame.css') < html.find('premium.css'):
    bad.append('index.html: agent-frame.css must load AFTER premium.css')
need(html, 'id="i-help"', 'index.html: the Help icon is missing')

# --- words: Amharic and English in step
en = json.loads(read('lang/en.json') or '{}')
am = json.loads(read('lang/am.json') or '{}')
if set(en) != set(am):
    bad.append('lang: en and am must have the same keys: ' + ', '.join(sorted(set(en) ^ set(am))[:6]))
for k in ('login.badge', 'login.not_agent', 'login.become', 'trust.secure', 'trust.help'):
    if k not in en or k not in am:
        bad.append('lang: missing ' + k)
if en.get('nav.pay') != 'Pay' or en.get('nav.me') != 'Me':
    bad.append('lang/en.json: the tabs must read Pay and Me')
if not re.search(r'[\u1200-\u137F]', am.get('login.badge', '')):
    bad.append('lang/am.json: the badge must be in Amharic')

# --- cache
m = re.search(r"var CACHE = 'etel-agent-v(\d+)'", sw)
if not m or int(m.group(1)) < 30:
    bad.append('sw.js: CACHE must be etel-agent-v30 or higher')
need(sw, 'agent-frame.css', 'sw.js: the new css is not in the offline list')
for name, low in (('app.css', 12), ('app.js', 25), ('agent-frame.css', 1)):
    m2 = re.search(re.escape(name) + r'\?v=(\d+)', html)
    if not m2 or int(m2.group(1)) < low:
        bad.append('index.html: bump %s to v%d or higher' % (name, low))
    m3 = re.search(re.escape(name) + r'\?v=(\d+)', sw)
    if not m3 or (m2 and m3 and m2.group(1) != m3.group(1)):
        bad.append('sw.js: the offline list must use the same %s version as index.html' % name)

if bad:
    print('FAIL: %d problem(s)' % len(bad))
    for b in bad:
        print('  - ' + b)
    raise SystemExit(1)
print('OK: Agent A1 sign-in and frame are wired')
