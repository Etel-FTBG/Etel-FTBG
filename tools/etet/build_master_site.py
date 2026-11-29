#!/usr/bin/env python3
"""Builds the Etel Group MASTER PAGE as its own small site for https://etel.et (a separate hosting from ethelmarket.com).  29 Nov 2026
Run from the repo root:   python3 tools/etet/build_master_site.py <output folder> [--zip] [--id-host id.etel.et]
(--id-host: send the EtelId links (Apply, Member portal ...) to https://id.etel.et/... instead of https://ethelmarket.com/EtelId/... - use it once id.etel.et works)
Result = the files to upload into the public_html of the etel.et hosting:
  index.html, privacy.html, terms.html, cookie-policy.html, favicon.ico, favicon-32.png, robots.txt, sitemap.xml, .htaccess,
  EtelGroup/{css,js,icons,site.webmanifest}, design-system/etel-tokens.css, delivery/js/etel-langs.js, delivery/i18n/*.js
What is changed on the way:
  - every link to another system (/delivery/, /EtelId/, /Etel.Pay/, /EtelAi/, /EtelGebeya/, /EtelTaxi/, /etel.madeya/ ...) becomes https://ethelmarket.com/... (those systems stay on the main hosting for now)
  - the company list, page texts, member count, launch sign-up and the contact form are read from / sent to https://ethelmarket.com (its API allows the origin etel.et)
  - canonical, hreflang, og:url, JSON-LD and the web manifest say https://etel.et
"""
import os, re, shutil, sys, zipfile
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
MAIN = 'https://ethelmarket.com'
SELF = 'https://etel.et'
SYS = r'(?:delivery|EtelId|Etel\.Pay|EtelAi|EtelGebeya|EtelTaxi|etel\.madeya|EtelMadeya|EtelERP)'
KEEP_LOCAL = ('/delivery/js/etel-langs.js', '/delivery/i18n/')
ID_HOST = ''   # set by --id-host

def read(p): return open(os.path.join(R, p), encoding='utf-8').read()
def write(out, p, t):
    q = os.path.join(out, p); os.makedirs(os.path.dirname(q) or out, exist_ok=True)
    open(q, 'w', encoding='utf-8', newline='\n').write(t)

def to_main(t):
    """root-relative links to the other systems -> absolute links on the main site (except the shared language files)"""
    if ID_HOST:
        t = t.replace('https://ethelmarket.com/EtelId', 'https://' + ID_HOST)                       # JSON-LD and other full addresses
        t = re.sub(r'(?<![/\w.])ethelmarket\.com/EtelId(?![/\w])', ID_HOST, t)                     # the address written in the text
    if ID_HOST:   # EtelId has its own address: /EtelId/etel-id/apply/ -> https://id.etel.et/etel-id/apply/
        t = re.sub(r'''((?:href|src|action)=["']|['"(])/EtelId(?=/|["'?#])([^"'\s)<>]*)''', lambda m: m.group(1) + 'https://' + ID_HOST + (m.group(2) or '/'), t)
    def r(m):
        path = m.group(2)
        if any(path.startswith(k) for k in KEEP_LOCAL): return m.group(0)
        return m.group(1) + MAIN + path
    t = re.sub(r'''((?:href|src|action)=["']|['"(])(/%s(?:/|["'?#]|(?=[A-Za-z%%0-9_.-]))[^"'\s)<>]*)''' % SYS, r, t)
    return t

def self_seo(t):
    """page-level SEO addresses say etel.et"""
    t = t.replace("window.ETEL_GROUP_API = 'EtelGroup/api/boot.php';", "window.ETEL_GROUP_API = '%s/EtelGroup/api/boot.php';" % MAIN)
    t = t.replace("navigator.serviceWorker.register('/EtelGroup/sw.js', { scope: '/' }).catch(() => {});", "/* no service worker on etel.et yet */")
    t = t.replace('"url": "https://ethelmarket.com"', '"url": "https://etel.et"')
    # the brand name shown on the page: ethelmarket.com -> etel.et (but not e-mail addresses, paths such as ethelmarket.com/EtelId, or links)
    t = re.sub(r'(?<![/@.\w-])ethelmarket\.com(?![/\w.-])', 'etel.et', t)
    t = re.sub(r'https://ethelmarket\.com/(?=["\'?]|privacy\.html|terms\.html|cookie-policy\.html)', SELF + '/', t)
    t = t.replace('<link rel="dns-prefetch" href="https://ethelmarket.com">', '<link rel="dns-prefetch" href="https://ethelmarket.com">')
    return t

def build(out):
    if os.path.exists(out): shutil.rmtree(out)
    os.makedirs(out)
    # pages
    idx = read('EtelGroup/index.html')
    idx = idx.replace('<script src="/delivery/js/etel-help-fab.js" defer></script>', '')   # the help button needs the Delivery help pages beside it
    idx = re.sub(r'<script[^>]*etel-help-fab\.js[^>]*></script>\s*', '', idx)
    inject = "<script>window.ETEL_GROUP_API = '%s/EtelGroup/api/boot.php';</script>\n" % MAIN
    idx = idx.replace('<link rel="icon"', inject + '<link rel="icon"', 1)
    for name, src in (('index.html', idx), ('privacy.html', read('privacy.html')), ('terms.html', read('terms.html')), ('cookie-policy.html', read('cookie-policy.html'))):
        t = to_main(self_seo(src))
        write(out, name, t)
    # the master page's own files
    for sub in ('css', 'js'):
        for f in sorted(os.listdir(os.path.join(R, 'EtelGroup', sub))):
            if f.startswith('admin') or f in ('etel-2fa.js',): continue
            t = read('EtelGroup/%s/%s' % (sub, f))
            if f == 'main.js': t = t.replace("fetch('EtelGroup/php/contact.php'", "fetch('%s/EtelGroup/php/contact.php'" % MAIN)
            if sub == 'js': t = to_main(t)
            write(out, 'EtelGroup/%s/%s' % (sub, f), t)
    for dp, _d, fs in os.walk(os.path.join(R, 'EtelGroup', 'icons')):
        if os.sep + 'uploads' in dp: continue
        for f in fs:
            rel = os.path.relpath(os.path.join(dp, f), R)
            q = os.path.join(out, rel); os.makedirs(os.path.dirname(q), exist_ok=True); shutil.copyfile(os.path.join(dp, f), q)
    wm = read('EtelGroup/site.webmanifest').replace('https://ethelmarket.com/', SELF + '/')
    write(out, 'EtelGroup/site.webmanifest', wm)
    for f in ('favicon.ico', 'favicon-32.png'): shutil.copyfile(os.path.join(R, f), os.path.join(out, f))
    for src, dst in (('design-system/etel-tokens.css', 'design-system/etel-tokens.css'), ('delivery/js/etel-langs.js', 'delivery/js/etel-langs.js')):
        q = os.path.join(out, dst); os.makedirs(os.path.dirname(q), exist_ok=True); shutil.copyfile(os.path.join(R, src), q)
    for f in sorted(os.listdir(os.path.join(R, 'delivery', 'i18n'))):
        q = os.path.join(out, 'delivery/i18n', f); os.makedirs(os.path.dirname(q), exist_ok=True); shutil.copyfile(os.path.join(R, 'delivery/i18n', f), q)
    write(out, 'robots.txt', 'User-agent: *\nAllow: /\nSitemap: %s/sitemap.xml\n' % SELF)
    write(out, 'sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(
        '  <url>\n    <loc>%s/%s</loc>\n    <changefreq>%s</changefreq>\n    <priority>%s</priority>\n  </url>\n' % (SELF, p, c, pr)
        for p, c, pr in (('', 'weekly', '1.0'), ('privacy.html', 'yearly', '0.3'), ('terms.html', 'yearly', '0.3'), ('cookie-policy.html', 'yearly', '0.3'))) + '</urlset>\n')
    write(out, '.htaccess', """# etel.et master page (static site)
<IfModule mod_rewrite.c>
RewriteEngine On
RewriteCond %{HTTPS} off
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]
RewriteCond %{HTTP_HOST} ^www\\.etel\\.et$ [NC]
RewriteRule ^ https://etel.et%{REQUEST_URI} [R=301,L]
</IfModule>
<IfModule mod_headers.c>
Header always set X-Content-Type-Options "nosniff"
Header always set Referrer-Policy "strict-origin-when-cross-origin"
Header always set X-Frame-Options "SAMEORIGIN"
</IfModule>
<IfModule mod_expires.c>
ExpiresActive On
ExpiresByType image/png "access plus 30 days"
ExpiresByType image/webp "access plus 30 days"
ExpiresByType text/css "access plus 7 days"
ExpiresByType application/javascript "access plus 7 days"
</IfModule>
DirectoryIndex index.html
""")
    return out

def zip_dir(out, zp):
    with zipfile.ZipFile(zp, 'w', zipfile.ZIP_DEFLATED) as z:
        for dp, _d, fs in os.walk(out):
            for f in fs:
                p = os.path.join(dp, f); z.write(p, os.path.relpath(p, out))

if __name__ == '__main__':
    if len(sys.argv) < 2: print(__doc__); sys.exit(1)
    if '--id-host' in sys.argv: ID_HOST = sys.argv[sys.argv.index('--id-host') + 1].strip().lower()
    out = os.path.abspath(sys.argv[1]); build(out)
    if '--zip' in sys.argv: zip_dir(out, out.rstrip('/\\') + '.zip'); print('zip written:', out.rstrip('/\\') + '.zip')
    n = sum(len(f) for _d, _s, f in os.walk(out)); print('built', n, 'files in', out)
