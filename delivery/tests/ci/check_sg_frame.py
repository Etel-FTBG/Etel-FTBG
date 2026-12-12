"""Guards the Service Giver app frame (Phase 2, step 2): one name, navy side menu, phone tab bar, no floating buttons, no emoji, no website footer.

What is read here is only the code; the real proof is the Playwright run (counts floating buttons, emoji, tab targets).
- servicegiver.html: the name is "ETEL Shop" (no "ETEL Pro"), no emoji in the side menu or the header, no website footer (etel-footer),
  Two-step sign-in / Delete my account / Display Size are NOT in the side menu but ARE in Settings, links to css/servicegiver-frame.css and js/servicegiver-frame.js;
- js/servicegiver-frame.js: phone tab bar (Home, Orders, Menu, Money, More) that presses the real menu items, the 6 floating buttons move into the top bar
  (bell, refresh, chats, dark/light; Help goes to More), no apiCall/fetch, escapes what it prints;
- css/servicegiver-frame.css: navy side menu, green accent from --acc-shop, 44px targets, nothing under 13px, no purple / gradient / glow, hides the floating buttons;
- css/etel-tokens.css: --acc-shop in light and dark, both pass AA on their background;
- sw.js is etel-v382 or newer.
"""
import os
import re
import sys

root = __file__.rsplit('/tests/', 1)[0]
bad = []


def read(p):
    path = os.path.join(root, p)
    if not os.path.exists(path):
        bad.append('missing file: ' + p)
        return ''
    with open(path, encoding='utf-8') as f:
        return f.read()


EMOJI = re.compile('[\U0001F300-\U0001FAFF☀-➿⭐⬆✅❌️]')


def lum(h):
    h = h.lstrip('#')
    r, g, b = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)


def ratio(a, b):
    la, lb = lum(a), lum(b)
    if la < lb:
        la, lb = lb, la
    return (la + 0.05) / (lb + 0.05)


html = read('servicegiver.html')
js = read('js/servicegiver-frame.js')
css = read('css/servicegiver-frame.css')
tok = read('css/etel-tokens.css')
sw = read('sw.js')

# 1. the page
aside = re.search(r'<aside class="sidebar".*?</aside>', html, re.S)
aside = aside.group(0) if aside else ''
header = re.search(r'<header class="header">.*?</header>', html, re.S)
header = header.group(0) if header else ''
nav = re.search(r'<nav class="sidebar-menu"[^>]*>.*?</nav>', html, re.S)
nav = nav.group(0) if nav else ''
if 'ETEL Pro' in html:
    bad.append('servicegiver.html: the name "ETEL Pro" must go; the one name is "ETEL Shop"')
if html.count('ETEL Shop') < 2:
    bad.append('servicegiver.html: "ETEL Shop" must be the name in the side menu and in the header')
if EMOJI.search(aside):
    bad.append('servicegiver.html: the side menu still has emoji (use line icons from img/etel-icons.svg)')
if EMOJI.search(header):
    bad.append('servicegiver.html: the header still has emoji')
if 'etel-footer' in html.split('<style>')[-1].split('</style>')[-1] or '<footer' in html:
    bad.append('servicegiver.html: the website footer (Become a Courier, Market, ...) must not be inside the app')
for attr in ('data-etel-2fa-open', 'data-etel-delete-account-open', 'data-etel-display-open'):
    if attr in nav:
        bad.append('servicegiver.html: %s must not be in the side menu (move it under Settings)' % attr)
    if html.count(attr) < 1:
        bad.append('servicegiver.html: %s must still exist (Settings page)' % attr)
st = re.search(r'<div id="page-settings".*?<div id="page-staff"', html, re.S)
st = st.group(0) if st else ''
for attr in ('data-etel-2fa-open', 'data-etel-delete-account-open', 'data-etel-display-open'):
    if attr not in st:
        bad.append('servicegiver.html: %s must be inside the Settings page' % attr)
for page in ('dashboard', 'orders', 'services', 'qr-scanner', 'analytics', 'reviews', 'payments', 'settings', 'staff'):
    if 'data-page="%s"' % page not in nav:
        bad.append('servicegiver.html: the side menu lost the item for ' + page)
if 'css/servicegiver-frame.css?v=' not in html or 'js/servicegiver-frame.js?v=' not in html:
    bad.append('servicegiver.html: must link css/servicegiver-frame.css and js/servicegiver-frame.js with ?v=')

# 2. the script
for need in ("'Home'", "'Orders'", "'Menu'", "'Money'", "'More'", 'sgf-tabs', 'sgf-tools', '#sg-refresh-btn', '#etel-sound-chip', '#eoc-fab',
             '#dark-theme-toggle', '#etel-help-fab', 'aria-current', "'navigation'"):
    if need not in js:
        bad.append('js/servicegiver-frame.js: missing ' + need)
if re.search(r'apiCall\(|\bfetch\(', js):
    bad.append('js/servicegiver-frame.js: must not call the API')
if EMOJI.search(js):
    bad.append('js/servicegiver-frame.js: no emoji')
if len(js) > 30 * 1024 or len(css) > 30 * 1024:
    bad.append('servicegiver-frame.js / .css must stay under 30KB')

# 3. the css
for need in ('--sgf-acc', '#sg-refresh-btn', '#etel-refresh-btn', '#etel-help-fab', '#etel-sound-chip', '#dark-theme-toggle', '#eoc-fab', '.sgf-tabs', 'min-height: 44px',
             'Outfit', 'Noto Sans Ethiopic', '#061230'):
    if need not in css:
        bad.append('css/servicegiver-frame.css: missing ' + need)
if re.search(r'purple|#[89ab][0-9a-f]{2}[0-9a-f]{0,3}\b.*violet', css, re.I) or 'gradient(' in re.sub(r'\[style\*="gradient"\]', '', css):
    bad.append('css/servicegiver-frame.css: no purple, no gradients')
if re.search(r'box-shadow:[^;]*\b(0 0 \d+px|0 0 0 \d+px rgba\(246)', css):
    bad.append('css/servicegiver-frame.css: no glow')
for m in re.finditer(r'font-size:\s*(\d+)px', re.sub(r'\[style\*="[^"]*"\]', '', css)):
    if int(m.group(1)) < 13:
        bad.append('css/servicegiver-frame.css: text under 13px (%spx)' % m.group(1))
        break

# 4. the token
light = re.search(r':root\s*\{(.*?)\n\}', tok, re.S)
light = light.group(1) if light else ''
dark = re.search(r'\[data-theme="dark"\][^{]*\{(.*?)\}', tok, re.S)
dark = dark.group(1) if dark else ''
ml = re.search(r'--acc-shop:\s*(#[0-9A-Fa-f]{6})', light)
md = re.search(r'--acc-shop:\s*(#[0-9A-Fa-f]{6})', dark)
if not ml or not md:
    bad.append('css/etel-tokens.css: --acc-shop is needed in the light AND the dark block')
else:
    if ratio(ml.group(1), '#FFFFFF') < 4.5:
        bad.append('css/etel-tokens.css: light --acc-shop %s is under 4.5:1 on white' % ml.group(1))
    if ratio(md.group(1), '#0D0F14') < 4.5:
        bad.append('css/etel-tokens.css: dark --acc-shop %s is under 4.5:1 on carbon' % md.group(1))
    if ratio(md.group(1), '#061230') < 4.5:
        bad.append('css/etel-tokens.css: dark --acc-shop %s is under 4.5:1 on navy' % md.group(1))

m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
if not m or int(m.group(1)) < 381:
    bad.append('sw.js: CACHE_NAME must be etel-v382 or newer')

if bad:
    print('check_sg_frame: FAILED')
    for b in bad:
        print('  ' + b)
    sys.exit(1)
print('check_sg_frame: ok')
