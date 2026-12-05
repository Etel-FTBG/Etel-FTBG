#!/usr/bin/env python3
"""shop.etel.et = the Market on its own short name (docs/ETET_SHOP.md, 5 Dec 2026).
Checks: the .htaccess block (one host, no redirect, the exceptions incl. .well-known and Etel.Pay) and where its rule sends real paths;
every mapped target exists in the repo; the real PHP of config/app.php (host shop.etel.et -> https://shop.etel.et even with a .env APP_URL,
other hosts unchanged), the prefix cut in public/index.php, SITE_URL in api/config.php; the checkout payment call is same-origin; robots for the name.
Not run on Apache or LiteSpeed."""
import os, re, subprocess, sys
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
bad = []
def rd(p): return open(os.path.join(R, p), encoding='utf-8', errors='replace').read()
def php(code, **env):
    e = dict(os.environ); e.update(env)
    return subprocess.run(['php', '-r', code], capture_output=True, text=True, cwd=R, env=e).stdout.strip()

doc = rd('docs/ETET_SHOP.md')
m = re.search(r'```apache\n(.*?)```', doc, re.S)
blk = m.group(1) if m else ''
lines = [l for l in blk.split('\n') if l.strip() and not l.startswith('#')]
if not m or len(lines) != 3: bad.append('the doc block must hold exactly 3 rule lines (found %d)' % len(lines))
else:
    c1, c2, rule = lines
    if c1 != r'RewriteCond %{HTTP_HOST} ^shop\.etel\.et$ [NC]': bad.append('first line must be the shop host condition')
    mc = re.match(r'RewriteCond %\{REQUEST_URI\} !\^/\(([^)]*)\)\(/\|\$\)$', c2)
    if not mc: bad.append('second line must be the exception condition')
    else:
        ex = mc.group(1).split('|')
        for need in ('EtelGebeya', r'Etel\.Pay', 'EtelGroup', 'EtelId', 'EtelAi', r'\.well-known'):
            if need not in ex: bad.append('exception list must hold ' + need)
    if rule != r'RewriteRule ^(.*)$ /EtelGebeya/$1 [L]': bad.append('the rule must be an internal rewrite to /EtelGebeya/$1 with only [L]')
    if re.search(r'R=30[12]', blk): bad.append('no redirect in this block')
    # where does the rule send real addresses (the same as Apache would, for this one rule)
    excl = re.compile(r'^/(%s)(/|$)' % '|'.join(ex)) if mc else None
    def route(uri):
        if excl and excl.search(uri): return None
        return '/EtelGebeya/' + uri.lstrip('/')
    cases = {
        '/': '/EtelGebeya/', '/product/x': '/EtelGebeya/product/x', '/admin': '/EtelGebeya/admin', '/cart': '/EtelGebeya/cart',
        '/public/assets/img/no-image.svg': '/EtelGebeya/public/assets/img/no-image.svg', '/api/admin.php': '/EtelGebeya/api/admin.php',
        '/sitemap.xml': '/EtelGebeya/sitemap.xml', '/delivery': '/EtelGebeya/delivery',
        '/Etel.Pay/wallet/api/v2_verify.php': None, '/.well-known/pki-validation/a.txt': None, '/EtelGebeya/account': None,
        '/EtelGroup/php/coming_soon.php': None, '/EtelId/x': None, '/EtelAi/etel-ai-widget.js': None,
        '/EtelGebeyaX/y': '/EtelGebeya/EtelGebeyaX/y',
    }
    for uri, want in cases.items():
        if route(uri) != want: bad.append('%s -> %r, expected %r' % (uri, route(uri), want))
    for f in ('public/index.php', 'admin.html', 'api/admin.php', 'public/assets/img/no-image.svg', '.htaccess'):
        if not os.path.exists(os.path.join(R, 'EtelGebeya', f)): bad.append('EtelGebeya/%s must exist (a target of the rule)' % f)

# real PHP: config/app.php
cfg = "$_SERVER['HTTP_HOST']=$argv[1]; $c=require 'EtelGebeya/config/app.php'; echo $c['app']['url'];"
def url(host, **env):
    e = dict(os.environ); e.pop('APP_URL', None); e.update(env)
    return subprocess.run(['php', '-r', cfg, host], capture_output=True, text=True, cwd=R, env=e).stdout.strip()
for host, env, want in [('shop.etel.et', {}, 'https://shop.etel.et'), ('SHOP.etel.et:443', {}, 'https://shop.etel.et'),
                        ('shop.etel.et', {'APP_URL': 'https://ethelmarket.com/EtelGebeya'}, 'https://shop.etel.et'),
                        ('ethelmarket.com', {}, 'https://ethelmarket.com/EtelGebeya'), ('www.ethelmarket.com', {'APP_URL': 'https://x.example/m'}, 'https://x.example/m'),
                        ('gas.etel.et', {}, 'https://ethelmarket.com/EtelGebeya')]:
    got = url(host, **env)
    if got != want: bad.append('config app.url for host %s %s: %r, expected %r' % (host, env, got, want))

# real PHP: the prefix cut in public/index.php
ix = rd('EtelGebeya/public/index.php')
a = ix.find('$_egBase = '); b = ix.find('// Coming Soon gate')
if a < 0 or b < 0: bad.append('index.php: cannot find the prefix-cut code')
else:
    snip = ix[a:b]
    run = "$config=['app'=>['url'=>$argv[1]]]; $_SERVER['REQUEST_URI']=$argv[2]; " + snip + " echo $_egUri;"
    for base, uri, want in [('https://shop.etel.et', '/product/x?a=1', '/product/x'), ('https://shop.etel.et', '/', '/'),
                            ('https://shop.etel.et', '/EtelGebeya/account', '/account'), ('https://shop.etel.et', '/EtelGebeya', '/'),
                            ('https://shop.etel.et', '/EtelGebeyaX', '/EtelGebeyaX'),
                            ('https://ethelmarket.com/EtelGebeya', '/EtelGebeya/products', '/products'), ('https://ethelmarket.com/EtelGebeya', '/EtelGebeya/', '/')]:
        got = subprocess.run(['php', '-r', run, base, uri], capture_output=True, text=True, cwd=R).stdout.strip()
        if got != want: bad.append('index.php cut %s %s: %r, expected %r' % (base, uri, got, want))

# SITE_URL in api/config.php
ac = rd('EtelGebeya/api/config.php')
ms = re.search(r"^define\('SITE_URL',.*\);$", ac, re.M)
if not ms: bad.append('api/config.php: SITE_URL line not found')
else:
    for host, want in [('shop.etel.et', 'https://shop.etel.et'), ('ethelmarket.com', 'https://ethelmarket.com/EtelGebeya')]:
        got = php("$_SERVER['HTTP_HOST']='%s'; %s echo SITE_URL;" % (host, ms.group(0)))
        if got != want: bad.append('SITE_URL for %s: %r, expected %r' % (host, got, want))

# checkout: same-origin payment call
co = rd('EtelGebeya/app/Views/storefront/checkout.php')
if "const ETEL_PAY_API = '/Etel.Pay/wallet/api/v2_verify.php';" not in co: bad.append('checkout.php: ETEL_PAY_API must be the same-origin path')
if re.search(r"ETEL_PAY_API\s*=\s*'https?://", co): bad.append('checkout.php: ETEL_PAY_API must not be a full address')

# robots for the name
rb = php("$_SERVER['HTTP_HOST']='shop.etel.et'; include 'robots.php';")
dis = re.findall(r'^Disallow: (\S+)', rb, re.M)
if 'Sitemap: https://shop.etel.et/sitemap.xml' not in rb: bad.append('robots.txt of shop.etel.et must name its own sitemap')
for need in ('/admin', '/api/', '/checkout', '/account', '/cart', '/vendor-panel'):
    if need not in dis: bad.append('robots.txt of shop.etel.et must keep out ' + need)
if any(d in ('/', '/product', '/category', '/search') for d in dis): bad.append('robots.txt of shop.etel.et must not block the public pages')
ht = rd('.htaccess') if os.path.exists(os.path.join(R, '.htaccess')) else ''
if 'sitemap\\.xml' in rd('docs/ETET_SITEMAPS.md') and '(ride|delivery|gas|pay)' not in rd('docs/ETET_SITEMAPS.md'): bad.append('the sitemap rule must stay limited to the four names')
t = open(os.path.join(R, 'short-hosts.php'), 'rb').read()
if any(x > 127 for x in t): bad.append('short-hosts.php must be ASCII only')

for must in ('Roll-back', 'NOT run on Apache or LiteSpeed', '.bak5', '.htaccess.bakN', 'AutoSSL', 'Google Maps', 'ONE app at a time', '91.204.209.38', 'is NOT redirected yet', '.well-known'):
    if must not in doc: bad.append('the doc must say: ' + must)
if bad:
    print('FAIL check_etet_shop:\n - ' + '\n - '.join(bad)); sys.exit(1)
print('ok check_etet_shop')
