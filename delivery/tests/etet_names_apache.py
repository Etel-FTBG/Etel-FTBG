#!/usr/bin/env python3
"""Run by hand (NOT in CI): the five new names (docs/ETET_NAMES5.md) on a real Apache over HTTPS.
Needs: apache2 and openssl installed (apt install apache2), run as root or any user that can start apache on 127.0.0.1:8443.
It builds a throwaway web folder in /tmp that points at this repo, puts the doc's .htaccess block (after the four old names from
docs/ETET_SHORT.md) in it, starts Apache with the repo's own .htaccess files, and checks every name with a Host header.
    python3 delivery/tests/etet_names_apache.py"""
import html.parser, os, posixpath, re, shutil, ssl, subprocess, sys, time, urllib.error, urllib.request
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
D, C = '/tmp/etet_names_dr', '/tmp/etet_names_apc'
shutil.rmtree(D, ignore_errors=True); shutil.rmtree(C, ignore_errors=True); os.makedirs(D); os.makedirs(C)
for d in ('delivery', 'Etel.Pay', 'EtelMadeya', 'EtelId', 'EtelGroup'):
    os.symlink(os.path.join(R, d), os.path.join(D, d))
os.symlink(os.path.join(D, 'EtelMadeya'), os.path.join(D, 'Etel-Madeya'))
for f in ('robots.php', 'short-hosts.php', 'sitemap.php', 'robots.txt'):
    shutil.copy(os.path.join(R, f), D)
blk = lambda p: re.search(r'```apache\n(.*?)```', open(os.path.join(R, p), encoding='utf-8').read(), re.S).group(1)
open(os.path.join(D, '.htaccess'), 'w').write('RewriteEngine On\nRewriteRule ^robots\\.txt$ robots.php [L]\n' + blk('docs/ETET_SHORT.md') + '\n' + blk('docs/ETET_NAMES5.md'))
M = '/usr/lib/apache2/modules/mod_%s.so'
mods = 'mpm_prefork authz_core dir ssl socache_shmcb access_compat mime rewrite alias headers expires deflate setenvif filter autoindex negotiation env authz_host'.split()
open(os.path.join(C, 'apache2.conf'), 'w').write('ServerRoot "%s"\nUser www-data\nGroup www-data\nPidFile %s/pid\nListen 127.0.0.1:8443\n' % (C, C) +
    ''.join('LoadModule %s_module %s\n' % (m, M % m) for m in mods) +
    'ErrorLog %s/error.log\nTypesConfig /etc/mime.types\nDocumentRoot %s\n<Directory />\n Options FollowSymLinks\n AllowOverride All\n Require all granted\n</Directory>\nSSLEngine on\nSSLCertificateFile %s/c.pem\nSSLCertificateKeyFile %s/k.pem\n' % (C, D, C, C))
subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', C + '/k.pem', '-out', C + '/c.pem', '-days', '2', '-subj', '/CN=test'], capture_output=True)
subprocess.run(['chmod', '-R', 'o+rX', R], capture_output=True)
subprocess.run(['apache2', '-f', C + '/apache2.conf', '-k', 'start'], capture_output=True); time.sleep(2)
ctx = ssl.create_default_context(); ctx.check_hostname = False; ctx.verify_mode = ssl.CERT_NONE
class NoRedir(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
op = urllib.request.build_opener(urllib.request.HTTPSHandler(context=ctx), NoRedir)
def get(host, path):
    try:
        r = op.open(urllib.request.Request('https://127.0.0.1:8443' + path, headers={'Host': host}), timeout=20); return r.status, r.read().decode('utf-8', 'replace'), r.headers
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode('utf-8', 'replace'), e.headers
class P(html.parser.HTMLParser):
    def __init__(s): super().__init__(); s.u = []
    def handle_starttag(s, t, a):
        a = dict(a)
        for k in ('src', 'href'):
            v = a.get(k)
            if v and not v.startswith(('http', '//', '#', 'data:', 'mailto:', 'tel:', 'javascript:')): s.u.append(v)
bad = []
try:
    for host in ('driver.etel.et', 'agent.etel.et', 'equb.etel.et', 'staff.etel.et', 'admin.etel.et'):
        s, b, h = get(host, '/')
        if s != 200: bad.append((host, '/', s)); continue
        p = P(); p.feed(b); seen = set()
        for u in p.u:
            u = u.split('?')[0].split('#')[0]
            if not u or u in seen or u.startswith('/EtelId/'): continue      # EtelID is WordPress: not part of this local test
            seen.add(u); path = posixpath.normpath('/' + u) if not u.startswith('/') else u
            s2, _, h2 = get(host, path)
            if s2 == 302 and path.endswith('.html'): s2, _, _ = get(host, h2['Location'].replace('https://' + host, ''))
            if s2 != 200: bad.append((host, path, s2))
        print('%-16s front door 200, %d linked files checked' % (host, len(seen)))
        for path in ('/api/boot.php', '/js/core.js', '/css/signin.css', '/img/etel-icons.svg', '/fonts/outfit-400.woff2', '/sw.js'):
            if get(host, path)[0] != 200: bad.append((host, path, 'not 200'))
    for host, path, exp in (('driver.etel.et', '/delivery/driver/', 200), ('agent.etel.et', '/delivery/agent/index.html', 301), ('agent.etel.et', '/lang/en.json', 200), ('agent.etel.et', '/agent/lang/en.json', 200),
                            ('admin.etel.et', '/admin-login.html', 302), ('admin.etel.et', '/admin-login', 200), ('admin.etel.et', '/admin', 200), ('staff.etel.et', '/admin', 200),
                            ('delivery.etel.et', '/', 302), ('ride.etel.et', '/', 200), ('pay.etel.et', '/', 200), ('ethelmarket.com', '/delivery/agent/', 200)):
        s2 = get(host, path)[0]; print('%-16s %-28s %s' % (host, path, s2))
        if s2 != exp: bad.append((host, path, s2, 'expected', exp))
    # robots.txt for these names comes from robots.php (no PHP in this test Apache): checked by delivery/tests/ci/check_short_sitemaps.py
finally:
    subprocess.run(['apache2', '-f', C + '/apache2.conf', '-k', 'stop'], capture_output=True)
print('PROBLEMS:' if bad else 'ALL OK', bad if bad else '')
sys.exit(1 if bad else 0)
