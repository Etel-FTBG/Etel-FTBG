"""G0 (sign-in bugs): login.html and admin-login.html, 20 Dec 2026. ASCII only.
Guards the bug list of the sign-in redesign (docs/PHASE2_HANDOFF.md, "Sign-in pages and the Agent app"):
  1. no Google Fonts and no serif / mono / Syne / Cormorant / JetBrains / Georgia: Outfit + Noto Sans Ethiopic only,
     in the page, in every stylesheet it links, and in js/admin-sso.js;
  2. no emoji (pictures and dingbats such as the star sparkle): icons come from img/etel-icons.svg;
  3. no gradients, no glow, no rainbow line, no gold frame;
  4. no text under 13px (CSS and inline style);
  5. no floating Aa / Help / moon / AI buttons over the page (flags and tags), Help is a plain link in the footer;
  6. 'Continue with EtelID' on admin-login is a class with solid, readable colours (no transparent inline style);
  7. css/signin.css is linked LAST and carries a ?v=; the service worker cache name was bumped."""
import os
import re

ROOT = __file__.rsplit('/delivery/tests/', 1)[0]
D = os.path.join(ROOT, 'delivery')
PAGES = ['login.html', 'admin-login.html']
bad = []


def read(rel):
    p = os.path.join(D, rel)
    if not os.path.exists(p):
        bad.append('missing file: delivery/' + rel)
        return ''
    return open(p, encoding='utf-8', errors='replace').read()


EMOJI = re.compile(u'[\U0001F000-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u200D]')
FONT_BAD = re.compile(r"Cormorant|Syne|JetBrains|Georgia|Poppins|DM Serif|monospace|(?<!sans-)serif|fonts\.googleapis|fonts\.gstatic", re.I)


def strip_comments(t):
    t = re.sub(r'/\*.*?\*/', '', t, flags=re.S)
    return re.sub(r'<!--.*?-->', '', t, flags=re.S)


def sizes_under_13(css):
    out = []
    for m in re.finditer(r'font-size\s*:\s*([0-9.]+)\s*(px|em|rem)', css):
        v, u = float(m.group(1)), m.group(2)
        px = v if u == 'px' else v * 16
        if px < 13:
            out.append(m.group(0))
    return out


def local_css(html):
    out = []
    for m in re.finditer(r'<link[^>]+rel="stylesheet"[^>]+href="([^"?]+)', html):
        h = m.group(1)
        if not h.startswith('http'):
            out.append(h)
    return out


for page in PAGES:
    html = read(page)
    code = strip_comments(html)
    # --- 1 fonts
    if FONT_BAD.search(code):
        bad.append('%s: still has a banned font or Google Fonts (%s)' % (page, FONT_BAD.search(code).group(0)))
    links = local_css(html)
    for h in links:
        css = strip_comments(read(h))
        if re.search(r'@import\s+url\(\s*[\'"]?https?:', css):
            bad.append('%s links %s, which imports an outside font file' % (page, h))
        if h in ('css/signin.css',) and FONT_BAD.search(css):
            bad.append('css/signin.css has a banned font (%s)' % FONT_BAD.search(css).group(0))
        if h.endswith('etel-design-v4.css') or h.endswith('/etel.css') or h == 'css/etel.css':
            bad.append('%s still links %s (serif/mono fonts and Google Fonts)' % (page, h))
    # --- 2 emoji
    if EMOJI.search(code):
        bad.append('%s: emoji left: %s' % (page, ''.join(sorted(set(EMOJI.findall(code))))))
    # --- 3 gradients, glow
    if re.search(r'gradient\s*\(', code):
        bad.append('%s: has a gradient (%d)' % (page, len(re.findall(r'gradient\s*\(', code))))
    if re.search(r'background-clip\s*:\s*text', code):
        bad.append('%s: gradient text (background-clip:text)' % page)
    # --- 4 sizes
    small = sizes_under_13(code)
    if small:
        bad.append('%s: text under 13px: %s' % (page, ', '.join(sorted(set(small)))))
    # --- 5 floating things
    if 'etel-ai-widget' in code:
        bad.append(page + ': the ETEL AI bubble script is still on the sign-in page')
    if 'etel-help-fab' in code:
        bad.append(page + ': the round Help button script is still on the sign-in page')
    if 'ETEL_NO_THEME_FAB' not in code:
        bad.append(page + ': must set window.ETEL_NO_THEME_FAB = true (no moon button)')
    m = re.search(r'<script[^>]+etel-display-settings\.js[^>]*>', code)
    if not m or 'data-fab="off"' not in m.group(0):
        bad.append(page + ': the display-size script needs data-fab="off" (no floating Aa)')
    # --- 7 signin.css last
    if not links or links[-1] != 'css/signin.css':
        bad.append('%s: css/signin.css must be the LAST stylesheet, now: %s' % (page, links[-1] if links else 'none'))
    if not re.search(r'href="css/signin\.css\?v=\d+', html):
        bad.append(page + ': css/signin.css needs a ?v=N')

# --- shared CSS
sc = strip_comments(read('css/signin.css'))
if sc:
    if re.search(r'gradient\s*\(', sc):
        bad.append('css/signin.css has a gradient')
    if sizes_under_13(sc):
        bad.append('css/signin.css: text under 13px: %s' % ', '.join(sizes_under_13(sc)))
    if not re.search(r"(font-family|--si-font)\s*:\s*'?Outfit", sc):
        bad.append('css/signin.css must use Outfit')
    if 'Noto Sans Ethiopic' not in sc:
        bad.append('css/signin.css must use Noto Sans Ethiopic')
    if re.search(r'box-shadow\s*:[^;]*\b(?:[1-9]\d)px\s+[1-9]\d*px\s+(?:[2-9]\d)px', sc):
        bad.append('css/signin.css: a big blur shadow (glow)')
    if re.search(r'#E8C84A|#FFE9A8|#FDF6D8|#D4AF37', sc, re.I):
        bad.append('css/signin.css: the old yellow-on-dark colours are back')
    if not re.search(r'#F6C22B', sc, re.I):
        bad.append('css/signin.css: the ONE main button colour #F6C22B is missing')
    if re.search(r'position\s*:\s*fixed', sc):
        bad.append('css/signin.css: a fixed (floating) element on a sign-in page')
    if '.del-rtab-mark' not in sc:
        bad.append('css/signin.css lost the .del-rtab-mark style (role marks)')

# --- 6 admin SSO button
sso = strip_comments(read('js/admin-sso.js'))
if "style.background = 'transparent'" in sso or 'rgba(212,175,55,.6)' in sso:
    bad.append('js/admin-sso.js: the "Continue with EtelID" button still has a transparent inline style (unreadable)')
if 'del-auth-sso' not in sso:
    bad.append('js/admin-sso.js: the button must use the class del-auth-sso')
if 'del-auth-sso' not in sc:
    bad.append('css/signin.css: .del-auth-sso (readable second button) is missing')
if re.search(r'gradient\s*\(', sso) or EMOJI.search(sso):
    bad.append('js/admin-sso.js: gradient or emoji')

# --- Help link in login footer
lg = read('login.html')
if 'id="del-help-link"' not in lg:
    bad.append('login.html: Help must stay reachable as a plain link (id del-help-link) in the footer')
if not os.path.exists(os.path.join(D, 'js/signin-help.js')):
    bad.append('js/signin-help.js is missing (sets the Help link for the app in use)')

# --- sw cache
sw = read('sw.js')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
if not m or int(m.group(1)) < 426:
    bad.append('delivery/sw.js CACHE_NAME must be etel-v426 or higher')

if bad:
    print('FAIL check_signin_g0:')
    for b in bad:
        print(' -', b)
    raise SystemExit(1)
print('ok check_signin_g0')
