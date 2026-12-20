"""Customer app C0 (live bugs): the page loads the C0 files last, drops the old fonts, puts the city chip inside the header,
and the ETEL Pay text never mentions government approval. Static check; the browser test is delivery/tests/ui_customer_c0.js."""
import re
import sys

root = __file__.rsplit('/tests/', 1)[0]
read = lambda p: open(root + '/' + p, encoding='utf-8').read()
bad = []
html = read('customer.html')
js = read('js/customer.js')

# 1. the C0 files exist, are small, and load LAST
for f in ('css/customer-c0.css', 'js/customer-c0.js'):
    try:
        if len(read(f).encode('utf-8')) > 30000:
            bad.append(f + ' is over 30KB')
    except OSError:
        bad.append(f + ' is missing')
if not re.search(r'<link rel="stylesheet" href="css/customer-c0\.css\?v=\d+"', html):
    bad.append('customer.html must load css/customer-c0.css?v=N')
else:
    sheets = re.findall(r'<link rel="stylesheet" href="css/([^"?]+)', html)
    after = sheets[sheets.index('customer-c0.css') + 1:]
    if any(not re.match(r'customer-c\d+\.css$', x) for x in after):
        bad.append('customer-c0.css must be the last stylesheet (only later steps customer-cN.css may follow)')
if not re.search(r'<script src="js/customer-c0\.js\?v=\d+"', html):
    bad.append('customer.html must load js/customer-c0.js?v=N (a file, never inline)')
elif html.rfind('customer-c0.js') < html.rfind('js/customer.js'):
    bad.append('customer-c0.js must load after customer.js')

# 2. old fonts are gone from the page
if re.search(r'syne', html, re.I):
    bad.append('customer.html still preloads or names Syne')
if 'css/etel-fonts.css' in html:
    bad.append('customer.html still loads etel-fonts.css (Syne + Cormorant Garamond)')
try:
    c0 = read('css/customer-c0.css')
except OSError:
    c0 = ''
if not re.search(r"font-family:\s*'?Outfit'?\s*,\s*'Noto Sans Ethiopic'", c0):
    bad.append('customer-c0.css must set font-family Outfit + Noto Sans Ethiopic')
for w in ('Syne', 'Cormorant', 'Courier', 'Arial'):
    if w in c0:
        bad.append('customer-c0.css names the old font ' + w)

# 3. the city chip sits inside the header (it used to float over the title, EN button and sheets)
m = re.search(r'<script src="js/etel-area\.js[^>]*>', html)
if not m or 'data-chip-in=' not in m.group(0):
    bad.append('the etel-area script tag needs data-chip-in so the city chip sits in the header')

# 4. ETEL Pay: only "Coming soon"; never government approval; the name is right
for n, line in enumerate(js.split('\n'), 1):
    if re.search(r'government', line, re.I) and not line.lstrip().startswith('//'):
        bad.append('js/customer.js:%d mentions government approval' % n)
if '\u12a2E Pay' in js:
    bad.append('js/customer.js still has the broken name "\u12a2E Pay"')
if 'Cash, telebirr and bank transfer work now' not in js:
    bad.append('the ETEL Pay card must say "Cash, telebirr and bank transfer work now"')

# 5. the setup popup: remembered when SHOWN (once only), never over a sheet, no inline gradient or emoji
fn = re.search(r'function maybeShowPermissionsOnboarding\(\) \{.*?\n\}\n', js, re.S)
if not fn:
    bad.append('maybeShowPermissionsOnboarding() not found')
else:
    b = fn.group(0)
    if 'gradient' in b or re.search('[\U0001F300-\U0001FAFF\u2600-\u27BF]', b):
        bad.append('the setup popup still has a gradient or an emoji')
    if b.index("setItem('etel_customer_onboarded_v1'") > b.index("document.body.appendChild(bg)"):
        bad.append('the setup popup must remember "shown" BEFORE it is drawn (once only)')
    if 'sheetIsOpen' not in b:
        bad.append('the setup popup must not open over a sheet (sheetIsOpen)')

# 6. the service worker knows a new version
sw = read('sw.js')
if not re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw) or int(re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw).group(1)) < 425:
    bad.append('sw.js CACHE_NAME must be bumped (etel-v425 or higher)')

if bad:
    print('check_customer_c0 FAILED:')
    for x in bad:
        print(' -', x)
    sys.exit(1)
print('check_customer_c0 ok')
