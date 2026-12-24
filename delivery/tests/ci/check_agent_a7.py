"""A7 Agent Partners (the hub of "Register a partner"): delivery/agent/agent-partners.css + the hub in partners.js, 24 Dec 2026. ASCII only.
Guards: the hub is wrapped in .ptv, every old hook stays (data-act pt-new + data-k, .pt-kind, .pt-kt, .pt-ki, pt-open, pt-reload, the server numbers for what you earn),
the Start buttons are no longer gold (three equal choices), "changes needed" is amber (a to-do) and only a refusal is red, the old gold card line is off,
the wizard and every server action are untouched, versions bumped. Behaviour: delivery/tests/ui_agent_a7.js (browser, by hand); the older database
tests in delivery/tests/partners/ keep working because no old class or action was removed."""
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


pj, css, app, html, sw = read('partners.js'), read('agent-partners.css'), read('app.js'), read('index.html'), read('sw.js')
i = pj.find('function hub()')
hub = pj[i:pj.find('function bar()')] if i >= 0 else ''
if not hub:
    bad.append('partners.js: hub() is missing')
for needle, why in (("P.shell('<div class=\"ptv\">'", 'the hub must be wrapped in .ptv'), ('class="card pt-kind"', 'the .pt-kind cards'), ('class="pt-kt"', '.pt-kt'), ('class="pt-ki"', '.pt-ki'),
                    ('data-act="pt-new" data-k="', 'the Start buttons (pt-new + data-k)'), ('data-act="pt-open"', 'Continue / Fix and resend'), ('data-act="pt-reload"', 'the retry button'),
                    ("Q.fees[k]", 'what you earn must come from the server fees'), ("tx('mine')", 'the partner list'), ("tx('counts_wait')", 'the counts'), ("x.decision_note", 'the note from ETEL')):
    need(hub, needle, 'partners.js hub: ' + why + ' is missing')
if 'btn primary" data-act="pt-new"' in hub:
    bad.append('partners.js hub: the three Start buttons must not be gold (class "btn pt-go")')
need(hub, "x.status === 'submitted' || x.status === 'changes' ? 'warn'", 'partners.js hub: changes needed must be amber (warn), not red')
need(hub, "x.status === 'rejected' ? 'bad'", 'partners.js hub: only a refusal is red')
for act in ('fa_partner_list', 'fa_partner_get', 'fa_partner_save', 'fa_partner_submit', 'fa_partner_check', 'fa_agent_vehicles'):
    need(pj, "api('" + act + "'", 'partners.js: the action ' + act + ' is gone')
found = set(re.findall(r"api\('([a-z_]+)'", pj))
extra = found - {'fa_partner_list', 'fa_partner_get', 'fa_partner_save', 'fa_partner_submit', 'fa_partner_check', 'fa_agent_vehicles', 'get_service_areas'}
if extra:
    bad.append('partners.js: a new server action appeared: %s' % sorted(extra))
if re.search(r'\bfee\b[^_a-z]', hub) and 'Q.fees' not in hub:
    bad.append('partners.js hub: fees come from the server only')
for sel in ('.ptv .pt-kind', '.ptv .pt-fee', '.btn.pt-go', '.ptv .pt-it', '.ptv .pt-kind::before'):
    need(css, sel, 'agent-partners.css: ' + sel + ' is missing')
need(css, '.ptv .pt-kind::before{display:none}', 'agent-partners.css: the old gold card line must be off')
need(css, 'box-shadow:none', 'agent-partners.css: no glow on the cards')
if 'gradient' in css:
    bad.append('agent-partners.css: no gradient')
if re.search(r'font-size:\s*(?:1[0-2]|[0-9])px', css):
    bad.append('agent-partners.css: no text under 13px')
if any(ord(c) > 127 for c in css):
    bad.append('agent-partners.css: ASCII only')
need(html, 'agent-partners.css?v=', 'index.html: agent-partners.css is not loaded')
if html.find('agent-partners.css') < html.find('agent-riders.css'):
    bad.append('index.html: agent-partners.css must load after agent-riders.css')
need(sw, 'agent-partners.css?v=', 'sw.js: agent-partners.css is not in the shell')
mp, ma_ = re.search(r"sc\.src = 'partners\.js\?v=(\d+)'", app), re.search(r'partners\.js\?v=(\d+)', sw)
if not mp or int(mp.group(1)) < 8 or not ma_ or ma_.group(1) != mp.group(1):
    bad.append('partners.js must be ?v=8 or higher, the same in app.js and sw.js')
m = re.search(r"CACHE = 'etel-agent-v(\d+)'", sw)
if not m or int(m.group(1)) < 36:
    bad.append('sw.js: CACHE must be etel-agent-v36 or higher')
ma, ms = re.search(r'app\.js\?v=(\d+)', html), re.search(r'app\.js\?v=(\d+)', sw)
if not ma or not ms or ma.group(1) != ms.group(1) or int(ma.group(1)) < 31:
    bad.append('app.js version must be 31 or higher and the same in index.html and sw.js')

if bad:
    print('FAIL: %d problem(s)' % len(bad))
    for b in bad:
        print('  - ' + b)
    raise SystemExit(1)
print('OK: Agent A7 Partners hub is wired')
