"""Guards the new Admin frame (Phase 2, step 2A).

The Admin frame is the left navy menu, the small header and the page header
(breadcrumb, title, ONE gold main action), global search and notifications.
It is built on css/etel-tokens.css + css/etel-components.css and must:
  - load the tokens, the components and css/admin-frame.css after the old admin CSS,
    and js/admin-frame.js after the menu scripts (admin-nav.js, admin-workspaces.js)
  - group the menu as Overview, Delivery, Ride, Money, People, Shops, Agents, Settings, System
  - keep the three workspaces (Delivery, Ride, Company), Ctrl+K search, the capability check,
    two-step sign-in and every menu item with its click handler
  - use the line icon sprite, never emoji (menu, header, user menu), never purple, no gradient, no glow,
    no text under 13px, only the brand fonts
  - give every icon-only button an aria-label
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


html = read('admin.html')
nav = read('js/admin-nav.js')
ws = read('js/admin-workspaces.js')
pc = read('js/admin-person-card.js')
fjs = read('js/admin-frame.js')
fcss = read('css/admin-frame.css')
sprite = read('img/etel-icons.svg')
icons = set(re.findall(r'<symbol id="i-([a-z0-9-]+)"', sprite))

# ---------- load order ----------
def pos(pat):
    m = re.search(pat, html)
    return m.start() if m else -1


p_old = pos(r'css/etel-readable\.css')
p_tok = pos(r'href="css/etel-tokens\.css\?v=\d+"')
p_cmp = pos(r'href="css/etel-components\.css\?v=\d+"')
p_frm = pos(r'href="css/admin-frame\.css\?v=\d+"')
if min(p_tok, p_cmp, p_frm) < 0:
    bad.append('admin.html must link css/etel-tokens.css, css/etel-components.css and css/admin-frame.css with ?v=')
elif not (p_old < p_tok < p_cmp < p_frm):
    bad.append('admin.html: load tokens, then components, then admin-frame.css, all after etel-readable.css')
p_ws = pos(r'js/admin-workspaces\.js\?v=\d+')
p_fjs = pos(r'src="js/admin-frame\.js\?v=\d+"')
if p_fjs < 0:
    bad.append('admin.html must load js/admin-frame.js?v=')
elif p_fjs < p_ws:
    bad.append('admin-frame.js must load after admin-workspaces.js')
for f, minv in (('admin-nav.js', 13), ('admin-workspaces.js', 12), ('admin-person-card.js', 2)):
    m = re.search(re.escape('js/' + f) + r'\?v=(\d+)', html)
    if not m or int(m.group(1)) < minv:
        bad.append('bump js/%s to ?v=%d or more (the file changed)' % (f, minv))
if 'fonts.googleapis.com' in html and 'Poppins' in html and p_frm < 0:
    bad.append('admin.html still depends on Poppins only')

# ---------- keep what works ----------
for need in ('js/admin-search-pro.js', 'js/admin-roles.js', 'data-etel-2fa-open', 'data-etel-shield-open', 'data-etel-display-open'):
    if need not in html:
        bad.append('admin.html lost ' + need)
for page in ('dashboard', 'orders', 'users', 'couriers', 'servicegivers', 'items', 'rides', 'ridepay', 'pricing', 'menucat', 'promos',
             'telebirr', 'reports', 'updater', 'support', 'orderchats', 'launch', 'releases', 'settings', 'branding', 'roles',
             'finance', 'equb', 'danger', 'documents'):
    if not re.search(r'data-page="%s"[^>]*onclick="switchPage\(\'%s\'' % (page, page), html):
        bad.append('admin.html lost the menu item ' + page + ' or its click handler')
for name, txt in (('admin-frame.js', fjs), ('admin-nav.js', nav), ('admin-workspaces.js', ws)):
    if re.search(r"removeAttribute\(\s*['\"]onclick", txt) or re.search(r'\.onclick\s*=\s*null', txt):
        bad.append(name + ' must not remove click handlers')
if 'AdminNav' not in nav or 'AdminWS' not in ws:
    bad.append('window.AdminNav and window.AdminWS must stay')

# ---------- the menu groups ----------
labels = re.findall(r"\{\s*id:\s*'[a-z]+',\s*label:\s*'([^']+)'", nav.split('];', 1)[0])
want = ['Overview', 'Delivery', 'Ride', 'Money', 'People', 'Shops', 'Agents', 'Settings', 'System']
if labels != want:
    bad.append('admin-nav.js groups must be %s (are %s)' % (want, labels))
for g in re.findall(r"\{\s*id:\s*'([a-z]+)',\s*label:\s*'[^']+',\s*icon:\s*'([^']*)'", nav):
    if g[1] not in icons:
        bad.append('admin-nav.js group %s uses icon "%s" which is not in img/etel-icons.svg' % g)
wsl = re.findall(r"\{\s*id:\s*'(delivery|ride|company)',\s*label:\s*'([^']+)',\s*icon:\s*'([^']*)',\s*accent:\s*'([^']+)'", ws)
if [w[0] for w in wsl] != ['delivery', 'ride', 'company']:
    bad.append('admin-workspaces.js must keep the Delivery, Ride and Company workspaces')
for w in wsl:
    if w[2] not in icons:
        bad.append('workspace %s uses icon "%s" which is not in the sprite' % (w[0], w[2]))

# every menu page has a sprite icon in admin-frame.js
m = re.search(r'var\s+PAGE_ICON\s*=\s*\{(.*?)\};', fjs, re.S)
if not m:
    bad.append('admin-frame.js needs var PAGE_ICON = { page: icon }')
else:
    pairs = dict(re.findall(r"'?([#a-z0-9]+)'?\s*:\s*'([a-z0-9-]+)'", m.group(1)))
    pages = set(re.findall(r"'([#a-z0-9]+)'", ' '.join(re.findall(r'pages:\s*\[([^\]]*)\]', nav))))
    for p in sorted(pages):
        if p not in pairs:
            bad.append('admin-frame.js PAGE_ICON has no icon for menu page ' + p)
    for p, ic in pairs.items():
        if ic not in icons:
            bad.append('admin-frame.js: icon "%s" (page %s) is not in img/etel-icons.svg' % (ic, p))

# ---------- brand rules ----------
emoji = re.compile('[\U0001F300-\U0001FAFF☀-➿\U0001F000-\U0001F2FF]|\\\\uD83[CDE]')


def is_purple(h):
    h = h.lstrip('#')
    if len(h) == 3:
        h = ''.join(c * 2 for c in h)
    r, g, b = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    mx, mn = max(r, g, b), min(r, g, b)
    if mx - mn < 0.15:
        return False
    d = mx - mn
    if mx == r:
        hue = 60 * (((g - b) / d) % 6)
    elif mx == g:
        hue = 60 * ((b - r) / d + 2)
    else:
        hue = 60 * ((r - g) / d + 4)
    return 255 <= hue <= 320


for name, txt in (('admin-frame.js', fjs), ('admin-frame.css', fcss), ('admin-nav.js', nav), ('admin-workspaces.js', ws),
                  ('admin-person-card.js (the user menu)', pc)):
    if emoji.search(txt):
        bad.append('emoji found in ' + name)
    for h in re.findall(r'#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})\b', txt):
        if is_purple('#' + h):
            bad.append('purple colour #%s in %s' % (h, name))
    if re.search(r'gradient\(', txt):
        bad.append('gradient in ' + name)
    if re.search(r'text-shadow\s*:(?!\s*none)', txt):
        bad.append('text-shadow (glow) in ' + name)
    for px in re.findall(r'font-size\s*:\s*(\d+(?:\.\d+)?)px', txt):
        if float(px) < 13:
            bad.append('text under 13px (%spx) in %s' % (px, name))
    for fam in re.findall(r'font-family\s*:\s*([^;}\'"]+)', txt):
        for f in fam.split(','):
            f = f.strip().strip('"\'').lower()
            if f and not f.startswith('var(') and f not in ('outfit', 'noto sans ethiopic', 'system-ui', 'sans-serif', 'inherit', '!important'):
                bad.append('font %s in %s' % (f, name))
for sh in re.findall(r'box-shadow\s*:\s*([^;}]+)', fcss):
    if re.search(r'rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)', sh):
        r, g, b = [int(x) for x in re.search(r'rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)', sh).groups()]
        if max(r, g, b) - min(r, g, b) > 40:
            bad.append('coloured shadow (glow) in admin-frame.css: ' + sh.strip())
if 'prefers-reduced-motion' not in fcss:
    bad.append('admin-frame.css needs a prefers-reduced-motion rule')
if ':focus-visible' not in fcss:
    bad.append('admin-frame.css needs a :focus-visible rule')
if fcss.count('{') != fcss.count('}'):
    bad.append('admin-frame.css braces do not balance')
if '@import' in fcss:
    bad.append('admin-frame.css must not @import')
if 'var(--nav-bg)' not in fcss or 'var(--gold-500)' not in fcss and 'var(--primary)' not in fcss:
    bad.append('admin-frame.css must use the tokens (navy menu, gold main action)')

# ---------- header ----------
for need, why in (('af-crumb', 'a breadcrumb'), ('af-main', 'ONE gold main action'), ('gsr-open', 'the global search (Ctrl+K) button'),
                  ('nt-bell', 'the notifications bell'), ('etel-icons.svg#i-', 'the line icon sprite')):
    if need not in fjs:
        bad.append('admin-frame.js must handle ' + why + ' (' + need + ')')
for btn in re.findall(r'<button[^>]*>', fjs):
    if 'aria-label' not in btn and 'af-txt' not in btn:
        bad.append('admin-frame.js icon button without aria-label: ' + btn[:80])
if re.search(r'\son[a-z]+\s*=\s*\\?["\']', fjs):
    bad.append('admin-frame.js must not write inline on* handlers')
if '.innerHTML' in fjs and 'esc(' not in fjs:
    bad.append('admin-frame.js writes innerHTML without an esc() helper')

# ---------- frame part 2: one top bar, brand in the menu, theme button, menu counts, short names ----------
for f, minv in (('css/admin-frame.css', 2), ('js/admin-frame.js', 2), ('js/admin-nav.js', 14)):
    m = re.search(re.escape(f) + r'\?v=(\d+)', html)
    if not m or int(m.group(1)) < minv:
        bad.append('bump %s to ?v=%d or more (the file changed)' % (f, minv))
for need, why in (('af-brand', 'the logo and name at the top of the navy menu'),
                  ('af-theme', 'the dark/light button in the top bar'),
                  ('af-count', 'counts in the menu'),
                  ("'admin_live_ops'", 'live counts (orders waiting, requests searching, SOS)'),
                  ('ETELNotif', 'counts from the notification centre (shops, couriers, drivers to check)'),
                  ('data-af-old', 'the old page name kept so the find box still finds it'),
                  ('matchMedia', 'putting things back in the phone header on small screens')):
    if need not in fjs:
        bad.append('admin-frame.js must add ' + why + ' (' + need + ')')
if not re.search(r"af-theme[^\n]*aria-label", fjs):
    bad.append('the theme button needs an aria-label')
if 'data-af-old' not in nav:
    bad.append('admin-nav.js find box must also search the old page name (data-af-old)')
if '--af-side' not in fcss or not re.search(r'@media\s*\(min-width:\s*769px\)', fcss):
    bad.append('admin-frame.css needs the one-bar computer layout (--af-side, @media (min-width: 769px))')
m = re.search(r'var\s+SHORT\s*=\s*\{(.*?)\};', fjs, re.S)
if not m:
    bad.append('admin-frame.js needs var SHORT = { page: short name }')
else:
    short = dict(re.findall(r"'?([#a-z0-9]+)'?\s*:\s*'([^']+)'", m.group(1)))
    for p, want_name in (('servicegivers', 'Shops'), ('agents', 'Field agents'), ('liveops', 'Live now')):
        if short.get(p) != want_name:
            bad.append('short name for %s must be "%s"' % (p, want_name))
    am = read('i18n/am.js')
    words = list(short.values()) + ['Home', 'Search phone, order, ride, person', 'Dark mode', 'Light mode', 'Delivery and Ride']
    for w in words:
        if ('"%s":' % w) not in am:
            bad.append('i18n/am.js has no Amharic for "%s" (the language switch would show English)' % w)

# ---------- size ----------
for f in ('js/admin-frame.js', 'css/admin-frame.css', 'js/admin-workspaces.js', 'js/admin-nav.js'):
    path = os.path.join(root, f)
    if os.path.exists(path) and os.path.getsize(path) > 30 * 1024:
        bad.append(f + ' is over 30KB')

if bad:
    print('check_admin_frame: FAIL')
    for b in bad:
        print('  - ' + b)
    sys.exit(1)
print('check_admin_frame: ok')
