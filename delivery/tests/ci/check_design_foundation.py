"""Guards the 2030 design foundation (Phase 2, step 3).

Checks css/etel-tokens.css, css/etel-components.css, the self-hosted fonts,
img/etel-icons.svg and the gallery page design/index.html against the brand rules:
  - brand colours exist with the right values; one accent per app
  - no purple, no glow, no gradient, no emoji in the UI
  - only Outfit and Noto Sans Ethiopic, self-hosted; no text under 13px; tabular numbers
  - both themes pass WCAG AA (4.5:1) for text pairs
  - one icon set: 2px rounded line icons, every icon-only button has an aria-label
  - motion 150-250ms and off with reduced motion; touch targets 44px, main button 56px
  - weight: fonts + css + sprite stay small (phone first load budget)
"""
import gzip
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


tokens = read('css/etel-tokens.css')
comps = read('css/etel-components.css')
sprite = read('img/etel-icons.svg')
gallery = read('design/index.html')
css = tokens + '\n' + comps

# ---------- colours ----------
want = {'--navy-900': '#061230', '--gold-500': '#F6C22B', '--blue-500': '#1F7BFF', '--carbon': '#0D0F14',
        '--acc-ride': None, '--acc-delivery': None, '--acc-pay': None, '--acc-taxi': None, '--acc-gas': None}
for tok, val in want.items():
    m = re.search(re.escape(tok) + r'\s*:\s*([^;]+);', tokens)
    if not m:
        bad.append('etel-tokens.css lost token ' + tok)
    elif val and m.group(1).strip().upper() != val:
        bad.append('%s must be %s (is %s)' % (tok, val, m.group(1).strip()))


def hex2rgb(h):
    h = h.lstrip('#')
    if len(h) == 3:
        h = ''.join(c * 2 for c in h)
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def is_purple(h):
    r, g, b = [x / 255.0 for x in hex2rgb(h)]
    mx, mn = max(r, g, b), min(r, g, b)
    if mx - mn < 0.15:
        return False
    if mx == r:
        hue = (60 * ((g - b) / (mx - mn)) + 360) % 360
    elif mx == g:
        hue = 60 * ((b - r) / (mx - mn)) + 120
    else:
        hue = 60 * ((r - g) / (mx - mn)) + 240
    return 255 <= hue <= 320


for h in set(re.findall(r'#[0-9A-Fa-f]{6}\b|#[0-9A-Fa-f]{3}\b', css + sprite)):
    if is_purple(h):
        bad.append('purple colour is not allowed: ' + h)

if re.search(r'gradient\(', css):
    bad.append('no gradients in the design foundation (data and buttons are flat)')
if re.search(r'text-shadow', css):
    bad.append('no text-shadow (glow)')
for m in re.finditer(r'box-shadow\s*:\s*([^;]+);', css):
    v = m.group(1)
    if re.search(r'#F6C22B|#1F7BFF|246,\s*194|31,\s*123', v, re.I):
        bad.append('coloured box-shadow looks like glow: ' + v.strip())

emoji = re.compile('[\U0001F300-\U0001FAFF☀-➿\U0001F000-\U0001F2FF]')
for name, txt in (('etel-tokens.css', tokens), ('etel-components.css', comps), ('design/index.html', gallery), ('etel-icons.svg', sprite)):
    if emoji.search(txt):
        bad.append('emoji found in ' + name)

# ---------- type ----------
fams = set(f.strip().strip('\'"') for decl in re.findall(r'font-family\s*:\s*([^;]+);', css) for f in decl.split(','))
fams |= set(f.strip().strip('\'"') for d in re.findall(r'--font[a-z-]*\s*:\s*([^;]+);', tokens) for f in d.split(','))
allowed = {'Outfit', 'Noto Sans Ethiopic', 'system-ui', 'sans-serif', 'inherit'}
for f in fams:
    if f and not f.startswith('var(') and f not in allowed:
        bad.append('font not allowed: ' + f)
for src in re.findall(r'src\s*:\s*([^;]+);', tokens):
    if 'http' in src or '//' in src.replace('url(../fonts/', ''):
        bad.append('fonts must be self-hosted: ' + src.strip())
for fn in re.findall(r'url\(\.\./fonts/([^)]+)\)', tokens):
    if not os.path.exists(os.path.join(root, 'fonts', fn)):
        bad.append('font file missing: fonts/' + fn)
for need in ('Outfit', 'Noto Sans Ethiopic'):
    if not re.search(r"@font-face\s*\{[^}]*font-family:\s*'%s'" % need, tokens):
        bad.append('@font-face for %s is missing' % need)
for px in re.findall(r'font-size\s*:\s*(\d+(?:\.\d+)?)px', css):
    if float(px) < 13:
        bad.append('text under 13px: %spx' % px)
for v in re.findall(r'--fs-[a-z0-9]+\s*:\s*(\d+)px', tokens):
    if int(v) not in (13, 14, 16, 20, 24, 32):
        bad.append('type scale is 13/14/16/20/24/32 only, found %spx' % v)
if 'tabular-nums' not in css:
    bad.append('numbers must use tabular-nums')
if not re.search(r'lang="am"[^{]*\{[^}]*line-height:\s*(1\.6|var\(--lh-am\))', css) or not re.search(r'--lh-am\s*:\s*1\.6', tokens):
    bad.append('Amharic line height must be 1.6')

# ---------- themes and contrast ----------


def lum(h):
    def ch(c):
        c = c / 255.0
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = hex2rgb(h)
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)


def ratio(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def block(sel):
    m = re.search(sel + r'\s*\{([^}]*)\}', tokens)
    return dict(re.findall(r'(--[a-z0-9-]+)\s*:\s*(#[0-9A-Fa-f]{3,6})\s*;', m.group(1))) if m else None


light = block(r':root')
dark = block(r'\[data-theme="dark"\],\s*\.dark-theme')
if light is None:
    bad.append(':root token block missing')
if dark is None:
    bad.append('dark theme block must be [data-theme="dark"], .dark-theme (the apps use .dark-theme today)')
pairs = [('--text', '--bg'), ('--text', '--surface'), ('--text-2', '--surface'), ('--text-3', '--surface'), ('--text-3', '--bg'),
         ('--link', '--surface'), ('--ok', '--ok-bg'), ('--warn', '--warn-bg'), ('--bad', '--bad-bg'), ('--info', '--info-bg'),
         ('--on-primary', '--primary'), ('--nav-text', '--nav-bg')]
for name, th in (('light', light), ('dark', dark)):
    if not th:
        continue
    full = dict(light or {})
    full.update(th)
    for fg, bg in pairs:
        if fg not in full or bg not in full:
            bad.append('%s theme is missing %s or %s' % (name, fg, bg))
            continue
        r = ratio(full[fg], full[bg])
        if r < 4.5:
            bad.append('%s theme: %s on %s is %.2f:1, needs 4.5:1' % (name, fg, bg, r))

# ---------- motion, size ----------
for ms in re.findall(r'--t[a-z-]*\s*:\s*(\d+)ms', tokens):
    if not 150 <= int(ms) <= 250:
        bad.append('motion must be 150-250ms, found %sms' % ms)
if not re.search(r'prefers-reduced-motion:\s*reduce', css):
    bad.append('motion must switch off with prefers-reduced-motion')
if not re.search(r'--tap\s*:\s*44px', tokens) or not re.search(r'--tap-main\s*:\s*56px', tokens):
    bad.append('touch targets: --tap 44px and --tap-main 56px')
for r in re.findall(r'--r(?:-(?!pill)[a-z]+)?\s*:\s*(\d+)px', tokens):
    if int(r) not in (8, 12, 16, 24):
        bad.append('radius scale is 8/12/16/24 (and pill), found %spx' % r)
if ':focus-visible' not in css:
    bad.append('a visible focus ring is required')
if re.search(r'@import|expression\(|<script', css):
    bad.append('css must be plain: no @import, expression(), script')
for name, txt in (('etel-tokens.css', tokens), ('etel-components.css', comps)):
    if txt.count('{') != txt.count('}'):
        bad.append(name + ' has unbalanced braces')
# components are namespaced so they never clash with the old .btn/.card/.chip in the apps
for cls in set(re.findall(r'(?<![\w-])\.([a-z][a-z0-9-]*)', re.sub(r'/\*.*?\*/|url\([^)]*\)|\d\.\d+|\{[^}]*\}', '', comps, flags=re.S))):
    if not cls.startswith('e-') and cls not in ('dark-theme',):
        bad.append('component class must start with e-: .' + cls)

# ---------- icons ----------
syms = re.findall(r'<symbol\b([^>]*)>', sprite)
if len(syms) < 40:
    bad.append('icon sprite needs at least 40 icons, has %d' % len(syms))
ids = [re.search(r'id="([^"]+)"', s).group(1) for s in syms if re.search(r'id="([^"]+)"', s)]
if len(ids) != len(set(ids)) or any(not i.startswith('i-') for i in ids):
    bad.append('icon ids must be unique and start with i-')
if sprite and not re.search(r'<svg[^>]*stroke-width="2"[^>]*>', sprite) and not all('stroke-width="2"' in s for s in syms):
    bad.append('icons must use a 2px stroke')
if sprite and not re.search(r'stroke-linecap="round"', sprite):
    bad.append('icons must be rounded (stroke-linecap round)')
if re.search(r'<(image|script|foreignObject)\b|href="http', sprite):
    bad.append('sprite must be plain vector: no image, script, foreignObject or outside links')

# ---------- gallery ----------
if gallery:
    for f in ('css/etel-tokens.css', 'css/etel-components.css'):
        if '../' + f not in gallery:
            bad.append('gallery must load ../' + f)
    if 'noindex' not in gallery:
        bad.append('gallery page must be noindex')
    if re.search(r'\son[a-z]+="', gallery):
        bad.append('gallery must not use inline event handlers (CSP)')
    for btn in re.findall(r'<(?:button|a)\b[^>]*class="[^"]*e-btn[^"]*e-icon[^"]*"[^>]*>', gallery):
        if 'aria-label="' not in btn:
            bad.append('icon-only button without aria-label: ' + btn[:80])
    used = set(re.findall(r'etel-icons\.svg#(i-[a-z0-9-]+)', gallery))
    missing = used - set(ids)
    if missing:
        bad.append('gallery uses icons not in the sprite: ' + ', '.join(sorted(missing)))
    for state in ('e-skeleton', 'e-empty', 'e-error', 'e-offline'):
        if state not in gallery:
            bad.append('gallery must show the %s state' % state)
    if re.search(r'5\s*%\s*fee', gallery, re.I):
        bad.append('never show the 5% fee')

# ---------- weight ----------
total = 0
for p in ('css/etel-tokens.css', 'css/etel-components.css', 'img/etel-icons.svg'):
    fp = os.path.join(root, p)
    if os.path.exists(fp):
        total += len(gzip.compress(open(fp, 'rb').read(), 9))
for fn in set(re.findall(r'url\(\.\./fonts/([^)]+)\)', tokens)):
    fp = os.path.join(root, 'fonts', fn)
    if os.path.exists(fp):
        total += os.path.getsize(fp)
if total > 150 * 1024:
    bad.append('foundation weighs %d KB (gzip css+sprite, plus fonts); keep it under 150 KB so each phone app stays under 250 KB' % (total // 1024))

if bad:
    print('check_design_foundation FAILED:')
    for b in bad:
        print(' -', b)
    sys.exit(1)
print('check_design_foundation ok (%d icons, %d KB)' % (len(ids), total // 1024))
