"""Equb has its own sign-in: delivery/equb/ (equb-signin.js, equb-signin.css, index.html), 21 Dec 2026. ASCII only in the checks.
On equb.etel.et there is no other ETEL app to borrow a sign-in from, so the page signs the person in itself. Guards: the old
"log into an Etel app first" dead end is gone, the page calls etelid_login (the same call as every ETEL app) without spaces in the number,
keeps what was typed when it fails or asks for the two-step code, saves the token under the same keys, and the rest of Equb is untouched.
Look rules: ONE gold button, no gradient, no emoji, 13px or more, Outfit, no floating Aa button over it. Behaviour: delivery/tests/ui_equb_signin.js."""
import os
import re

ROOT = __file__.rsplit('/delivery/tests/', 1)[0]
E = os.path.join(ROOT, 'delivery', 'equb')
bad = []


def read(n):
    p = os.path.join(E, n)
    if not os.path.exists(p):
        bad.append('missing file: delivery/equb/' + n)
        return ''
    return open(p, encoding='utf-8', errors='replace').read()


def need(txt, needle, why):
    if needle not in txt:
        bad.append(why)


html, js, css = read('index.html'), read('equb-signin.js'), read('equb-signin.css')
if 'You need to be logged into an Etel app first' in html:
    bad.append('index.html: the old dead-end line is still there')
need(html, 'EqubSignIn.show(init)', 'index.html: init() must show the sign-in when there is no token')
need(html, 'EqubSignIn.show(init, permRes.message)', 'index.html: an old or ended token must show the sign-in again')
need(html, 'id="esl"', 'index.html: the sign-in holder (#esl) is missing')
need(html, 'equb-signin.js?v=', 'index.html: equb-signin.js is not loaded')
need(html, 'equb-signin.css?v=', 'index.html: equb-signin.css is not loaded')
need(html, 'id="signout-btn"', 'index.html: the Sign out button is missing')
if html.find('equb-signin.js') > html.find('async function init()'):
    bad.append('index.html: equb-signin.js must load before the page script')
for api in ('equb_am_i_permitted', 'equb_list_packages', 'equb_get_my_groups', 'equb_join_group'):
    need(html, "'" + api + "'", 'index.html: the Equb call ' + api + ' is gone')

need(js, "action: 'etelid_login'", 'equb-signin.js: the call must be etelid_login')
need(js, "S.ident.replace(/\\s/g, '')", 'equb-signin.js: the number must be sent without spaces')
need(js, "KEY_TOK = 'etel_token'", 'equb-signin.js: the token must be saved under etel_token')
need(js, "KEY_USER = 'etel_user'", 'equb-signin.js: the user must be saved under etel_user')
need(js, 'requires_2fa', 'equb-signin.js: the two-step code is not handled')
need(js, "name=\"totp\"", 'equb-signin.js: the code field is missing')
need(js, 'S.pw = \'\'', 'equb-signin.js: the password must be cleared after sign-in')
need(js, 'signOut', 'equb-signin.js: sign out is missing')
need(js, "etel_lang", 'equb-signin.js: the language must come from etel_lang (shared by every ETEL app)')
need(js, "'etel:lang'", 'equb-signin.js: it must follow a language change')
for k in ('title', 'tag', 'badge', 'id', 'ph_id', 'pw', 'ph_pw', 'code', 'forgot', 'show', 'hide', 'go', 'busy', 'err', 'offline', 'secure', 'out'):
    if js.count('"%s":' % k) < 2:
        bad.append('equb-signin.js: the text "%s" must be in English and Amharic' % k)
if not re.search(r'"title": "[^"]*\\u12a5\\u1241\\u1265"', js):
    bad.append('equb-signin.js: the Amharic title must end with the word Equb in Amharic')
for w in ('eval(', 'document.write', 'localStorage.setItem(\'pw', 'console.log'):
    if w in js:
        bad.append('equb-signin.js must not use ' + w)
# the page text from the server goes in with textContent, never as HTML
need(js, 'e.textContent = S.err', 'equb-signin.js: the server message must be shown with textContent')

need(css, '#F6C22B', 'equb-signin.css: gold is missing')
need(css, '#061230', 'equb-signin.css: navy is missing')
need(css, "font-family:'Outfit'", 'equb-signin.css: Outfit is missing')
need(css, 'etel-display-host', 'equb-signin.css: the Aa display button must be hidden over the sign-in')
need(css, 'input.esl-i{background:transparent!important', 'equb-signin.css: the forced white inputs of equb-light.css must be beaten')
if 'gradient' in css.lower():
    bad.append('equb-signin.css must have no gradient')
for m in re.finditer(r'font:\s*(?:\d{3}\s+)?(\d+(?:\.\d+)?)px', css):
    if float(m.group(1)) < 13:
        bad.append('equb-signin.css: text under 13px')
if any(ord(c) > 127 for c in css):
    bad.append('equb-signin.css: ASCII only (use \\u escapes)')
if 'Syne' in css or 'JetBrains' in css or 'Cormorant' in css:
    bad.append('equb-signin.css: wrong font')
if len(re.findall(r'class="esl-go"', js)) != 1:
    bad.append('equb-signin.js: exactly ONE main (gold) button')

if bad:
    print('FAIL: %d problem(s)' % len(bad))
    for b in bad:
        print('  - ' + b)
    raise SystemExit(1)
print('OK: Equb has its own sign-in')
