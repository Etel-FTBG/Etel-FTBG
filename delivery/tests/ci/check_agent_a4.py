"""A4 Agent Book a ride: delivery/agent/book.js + agent-book.css, 20 Dec 2026. ASCII only.
Guards: the page keeps every action and field (phone or Etel Code, name, pickup, where to, distance, open trip, vehicles, confirm, rides I booked),
the ONE gold button says "Book <vehicle> - ETB <price>", the agent bonus line comes from the server rules, NO fee percent, no new action,
the page style is scoped to .bkv (the old .bk class belongs to the Home wallet), Amharic and English in step, versions bumped.
Behaviour: delivery/tests/ui_agent_a4.js (by hand)."""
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


book, css, html, sw, app = read('book.js'), read('agent-book.css'), read('index.html'), read('sw.js'), read('app.js')

# --- nothing lost
for api in ('fa_agent_vehicles', 'fa_agent_quote', 'fa_agent_book_ride', 'fa_agent_bookings'):
    need(book, "'" + api + "'", 'book.js: the action ' + api + ' is gone')
for fid in ('bk-phone', 'bk-name', 'bk-pickup', 'bk-dest', 'bk-km', 'bk-go', 'bk-yes', 'bk-map'):
    need(book, fid, 'book.js: ' + fid + ' is gone')
for act in ('bk-open', 'bk-veh', 'bk-go', 'bk-yes', 'bk-refresh'):
    need(book, 'data-act="' + act + '"', 'book.js: the button ' + act + ' is gone')
for key in ('vehicle_type: B.vtype', 'open: B.open ? 1 : 0', 'phone: B.phone.trim()'):
    need(book, key, 'book.js: the booking call lost ' + key)
known = {'fa_agent_vehicles', 'fa_agent_quote', 'fa_agent_book_ride', 'fa_agent_bookings'}
for m in re.finditer(r"api\('(fa_[a-z_]+)'", book):
    if m.group(1) not in known:
        bad.append('book.js: a new action must not be added in A4: ' + m.group(1))

# --- the new look
need(book, 'class="bkv"', 'book.js: the page must be wrapped in .bkv')
need(book, 'id="bk-golbl"', 'book.js: the button label (with the price) is missing')
need(book, "'bk.book_v'", 'book.js: "Book <vehicle> - ETB <price>" is missing')
need(book, "'bk.book_from'", 'book.js: the open-trip "from" button text is missing')
need(book, "bonus_first", 'book.js: the agent bonus line must use the server rule (rules.bonus_first)')
need(book, 'bv-bonus', 'book.js: the bonus line is missing')
need(book, 'bv-pick', 'book.js: the pickup dot is missing')
need(book, 'bv-drop', 'book.js: the where-to dot is missing')
if '%' in re.sub(r"'[^']*%[^']*'\s*\+\s*'", '', ''.join(re.findall(r"t\('bk\.[a-z_.]+'", book))):
    bad.append('book.js: no percent')
if re.search(r"(fee|commission)[^\n]{0,40}%", book + css, re.I):
    bad.append('a fee percent must never be shown')
for ln in css.split('\n'):
    sel = ln.split('{')[0].strip()
    if sel and not sel.startswith(('/*', '@', '.bkv', 'html[data-theme=light] .bkv')) and '{' in ln:
        bad.append('agent-book.css: every rule must be scoped to .bkv: ' + sel[:50])
if 'gradient' in css.lower():
    bad.append('agent-book.css must have no gradient')
for m in re.finditer(r'font:\s*(?:\d{3}\s+)?(\d+(?:\.\d+)?)px', css):
    if float(m.group(1)) < 13:
        bad.append('agent-book.css: text under 13px')
if any(ord(c) > 127 for c in css):
    bad.append('agent-book.css: ASCII only')
need(css, '#F6C22B', 'agent-book.css: the gold button is missing')
need(css, '#061230', 'agent-book.css: navy text on the gold button is missing')
need(html, 'agent-book.css?v=', 'index.html: agent-book.css is not loaded')
if html.find('agent-book.css') < html.find('agent-home.css'):
    bad.append('index.html: agent-book.css must load AFTER agent-home.css')
need(sw, 'agent-book.css', 'sw.js: the new css is not in the offline list')

# --- words
en = json.loads(read('lang/en.json') or '{}')
am = json.loads(read('lang/am.json') or '{}')
if set(en) != set(am):
    bad.append('lang: en and am must have the same keys: ' + ', '.join(sorted(set(en) ^ set(am))[:6]))
for k in ('bk.book_v', 'bk.book_from', 'bk.bonus_line'):
    if k not in en or k not in am:
        bad.append('lang: missing ' + k)
    elif not re.search(r'[\u1200-\u137F]', am[k]):
        bad.append('lang/am.json: ' + k + ' must be in Amharic')
    elif '%' in en[k] or '%' in am[k]:
        bad.append('lang: ' + k + ' must not show a percent')

# --- versions
m = re.search(r"var CACHE = 'etel-agent-v(\d+)'", sw)
if not m or int(m.group(1)) < 32:
    bad.append('sw.js: CACHE must be etel-agent-v32 or higher')
m1 = re.search(r"book\.js\?v=(\d+)", app)
m2 = re.search(r"book\.js\?v=(\d+)", sw)
if not m1 or int(m1.group(1)) < 6 or not m2 or m1.group(1) != m2.group(1):
    bad.append('book.js version: app.js and sw.js must agree and be v6 or higher')
for name, low in (('app.js', 27), ('agent-book.css', 1)):
    a1 = re.search(re.escape(name) + r'\?v=(\d+)', html)
    a2 = re.search(re.escape(name) + r'\?v=(\d+)', sw)
    if not a1 or int(a1.group(1)) < low:
        bad.append('index.html: bump %s to v%d or higher' % (name, low))
    if not a2 or (a1 and a1.group(1) != a2.group(1)):
        bad.append('sw.js: the offline list must use the same %s version as index.html' % name)

if bad:
    print('FAIL: %d problem(s)' % len(bad))
    for b in bad:
        print('  - ' + b)
    raise SystemExit(1)
print('OK: Agent A4 Book a ride is wired')
