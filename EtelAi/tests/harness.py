"""Shared test setup for ETEL AI: a temporary database, a private copy of EtelAi,
a PRETEND AI provider and a PRETEND Delivery server. Nothing real is called."""
import http.client, json, os, shutil, socket, subprocess, tempfile, threading, time
import urllib.parse, urllib.request, urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
AI = os.path.dirname(HERE)
REPO = os.path.dirname(AI)
DB = 'etelai_test_%d' % os.getpid()
DB_USER = os.environ.get('ETELAI_TEST_DB_USER', 'etel')
DB_PASS = os.environ.get('ETELAI_TEST_DB_PASS', 'etel_test_pw')
DB_HOST = os.environ.get('ETELAI_TEST_DB_HOST', '127.0.0.1')
ADMIN_ARGS = os.environ.get('MYSQL_ADMIN_ARGS', '-uroot').split()

FAILS = []


def check(name, cond, detail=''):
    if cond:
        print('  PASS  ' + name)
    else:
        print('  FAIL  ' + name + ('  -> ' + str(detail)[:300] if detail != '' else ''))
        FAILS.append(name)


def sql(q, db=DB):
    cmd = ['mysql'] + ADMIN_ARGS + ['-N', '-B', '--default-character-set=utf8mb4']
    if db:
        cmd.append(db)
    r = subprocess.run(cmd + ['-e', q], capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(r.stderr)
    return [line.split('\t') for line in r.stdout.strip('\n').split('\n') if line != '']


def free_port():
    s = socket.socket()
    s.bind(('127.0.0.1', 0))
    p = s.getsockname()[1]
    s.close()
    return p


class Pretend:
    """One small local server that is both the AI company and Delivery."""

    def __init__(self):
        self.ai = []        # every request body sent to the AI company
        self.delivery = []  # (action, body)
        self.script = []    # queued AI answers: str or {'tool': name, 'args': {}}
        self.fail = False
        self.roles = {}      # phone -> role at etel-ai in EtelID
        self.codes = {}      # one-time code -> (member answer, state)
        self.redeems = []
        self.id_down = False
        self.lock = threading.Lock()
        outer = self

        class H(BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def send(self, code, obj):
                raw = json.dumps(obj).encode()
                self.send_response(code)
                self.send_header('Content-Type', 'application/json')
                self.send_header('Content-Length', str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)

            def etelid(self, b):
                if outer.id_down:
                    return self.send(500, {})
                if self.headers.get('X-Etel-Service-Key') != 'test-etelid-key':
                    return self.send(403, {'code': 'forbidden'})
                if self.path.endswith('/sso_redeem'):
                    outer.redeems.append(b)
                    got = outer.codes.pop(b.get('code'), None)
                    if not got or b.get('app') != 'etel-ai' or b.get('state') != got[1]:
                        return self.send(401, {'code': 'bad_code', 'message': 'Invalid or expired code.'})
                    return self.send(200, {'ok': True, 'member': got[0]})
                if self.path.endswith('/check_role'):
                    role = outer.roles.get(b.get('phone'))
                    if not role or b.get('company_slug') != 'etel-ai':
                        return self.send(404, {'code': 'not_found'})
                    return self.send(200, {'ok': True, 'role_at': role})
                return self.send(404, {})

            def do_POST(self):
                body = self.rfile.read(int(self.headers.get('Content-Length') or 0)).decode()
                if self.path.startswith('/etelid/'):
                    return self.etelid(json.loads(body or '{}'))
                if self.path.startswith('/delivery'):
                    action = self.path.split('action=')[-1]
                    outer.delivery.append((action, json.loads(body or '{}')))
                    return self.send(200, outer.delivery_answer(action))
                with outer.lock:
                    outer.ai.append(body)
                    step = outer.script.pop(0) if outer.script else 'Pretend answer.'
                if outer.fail:
                    return self.send(500, {'error': {'message': 'PRETEND-PROVIDER-DETAIL sk-inside'}})
                if ':generateContent' in self.path:
                    part = {'text': step} if isinstance(step, str) else {
                        'functionCall': {'name': step['tool'], 'args': step.get('args', {})}}
                    return self.send(200, {'candidates': [{'content': {'parts': [part]}}],
                                           'usageMetadata': {'promptTokenCount': 100, 'candidatesTokenCount': 20}})
                if isinstance(step, str):
                    msg = {'role': 'assistant', 'content': step}
                else:
                    msg = {'role': 'assistant', 'content': None, 'tool_calls': [
                        {'id': 'c1', 'type': 'function', 'function': {
                            'name': step['tool'], 'arguments': json.dumps(step.get('args', {}))}}]}
                self.send(200, {'choices': [{'message': msg}],
                                'usage': {'prompt_tokens': 100, 'completion_tokens': 20}})

        self.port = free_port()
        self.server = ThreadingHTTPServer(('127.0.0.1', self.port), H)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.url = 'http://127.0.0.1:%d' % self.port

    def delivery_answer(self, action):
        if action == 'agent_ride_status':
            return {'success': True, 'data': {
                'status': 'accepted', 'fare': 85, 'driver_name': 'OtherPerson Kebede',
                'driver_phone': '+251911222333', 'pickup_address': 'Secret Street 9',
                'note': 'call 0911222333', 'driver': {'full_name': 'OtherPerson Kebede', 'rating': 4.8}}}
        return {'success': True, 'data': {'fare': 85, 'items': [], 'to_zone': '', 'resolved': True}}

    def reset(self):
        self.ai = []
        self.delivery = []
        self.script = []
        self.fail = False
        self.id_down = False
        self.redeems = []


class App:
    def __init__(self, pretend, soon=False, providers=None, bad_db=False):
        self.tmp = tempfile.mkdtemp(prefix='etelai_')
        self.root = os.path.join(self.tmp, 'www')
        shutil.copytree(AI, os.path.join(self.root, 'EtelAi'),
                        ignore=shutil.ignore_patterns('tests', 'backups', 'providers.json', 'providers.backup.php'))
        self.api_dir = os.path.join(self.root, 'EtelAi', 'api')
        if providers is None:
            providers = default_providers(pretend)
        with open(os.path.join(self.api_dir, 'providers.json'), 'w') as f:
            json.dump(providers, f)
        os.makedirs(os.path.join(self.root, 'EtelGroup', 'php', 'data'))
        shutil.copy(os.path.join(REPO, 'EtelGroup', 'php', 'coming_soon.php'), os.path.join(self.root, 'EtelGroup', 'php'))
        env = dict(os.environ, ETELAI_DB_HOST=DB_HOST, ETELAI_DB_NAME=DB, ETELAI_DB_USER=DB_USER,
                   ETELAI_DB_PASS='wrong' if bad_db else DB_PASS, ETELAI_DB_PREFIX='Etelid_',
                   ETELAI_DELIVERY_API_BASE=pretend.url + '/delivery', ETELAI_DELIVERY_SERVICE_KEY='test-delivery-key',
                   ETELAI_ETELID_KEY='test-etelid-key', ETELAI_ETELID_API=pretend.url + '/etelid',
                   ETELAI_ETELID_SSO='https://id.example.test/sso/start')
        self.pretend = pretend
        self.sessions = {}
        if soon:
            soon_file = os.path.join(self.tmp, 'soon.data.php')
            with open(soon_file, 'w') as f:
                f.write('<?php exit; ?>\n' + json.dumps({'on': True, 'secret': 'x' * 64, 'message_en': 'Soon'}))
            env['ETEL_TEST_SOON_FILE'] = soon_file
        self.port = free_port()
        self.log = open(os.path.join(self.tmp, 'php.log'), 'w')
        self.proc = subprocess.Popen(
            ['php', '-d', 'log_errors=1', '-d', 'display_errors=1', '-S', '127.0.0.1:%d' % self.port,
             '-t', self.root, os.path.join(HERE, 'router.php')], env=env, stdout=self.log, stderr=self.log)
        for _ in range(100):
            try:
                socket.create_connection(('127.0.0.1', self.port), 0.2).close()
                break
            except OSError:
                time.sleep(0.05)

    def http(self, path, body=None, headers=None, method=None):
        """Like a browser request, but no redirects are followed. Returns (code, headers, text)."""
        c = http.client.HTTPConnection('127.0.0.1', self.port, timeout=40)
        h = dict({'Content-Type': 'application/json', 'Host': 'ethelmarket.com'}, **(headers or {}))
        c.request(method or ('POST' if body is not None else 'GET'), '/EtelAi/api/' + path,
                  json.dumps(body) if body is not None else None, h)
        r = c.getresponse()
        out = (r.status, r.headers, r.read().decode('utf-8', 'replace'))
        c.close()
        return out

    def start(self, host='ethelmarket.com'):
        code, h, _ = self.http('auth.php?action=start', headers={'Host': host})
        jar = cookies(h)
        to = h.get('Location') or ''
        q = urllib.parse.parse_qs(urllib.parse.urlparse(to).query)
        return code, to, {k: v[0] for k, v in q.items()}, jar

    def sign_in(self, member, origin='https://ethelmarket.com'):
        """The whole hand-off with the pretend EtelID. Returns the headers of a signed-in browser."""
        _, _, q, jar = self.start()
        code = os.urandom(32).hex()
        self.pretend.codes[code] = (member, q.get('state'))
        status, h, text = self.http('auth.php?action=redeem', {'code': code, 'state': q.get('state')},
                                    {'Cookie': 'etelai_st=' + jar.get('etelai_st', ('', ''))[0], 'Origin': origin})
        got = cookies(h).get('etelai_s')
        if status != 200 or not got:
            return None
        cookie = 'etelai_s=' + got[0]
        me = json.loads(self.http('auth.php?action=me', headers={'Cookie': cookie})[2])['data']
        return {'Cookie': cookie, 'X-CSRF': me['csrf'], 'Origin': origin}

    def call(self, path, body=None, headers=None, raw=None):
        data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
        req = urllib.request.Request('http://127.0.0.1:%d/EtelAi/api/%s' % (self.port, path), data=data,
                                     headers=dict({'Content-Type': 'application/json'}, **(headers or {})))
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                code, text = r.status, r.read().decode('utf-8', 'replace')
        except urllib.error.HTTPError as e:
            code, text = e.code, e.read().decode('utf-8', 'replace')
        try:
            return code, json.loads(text), text
        except ValueError:
            return code, {}, text

    def chat(self, message, token=None, ip='41.0.0.1', **extra):
        body = dict({'message': message, 'project': 'delivery'}, **extra)
        return self.call('chat.php', body, dict({'X-Test-Ip': ip}, **(token or {})))

    def close(self):
        self.proc.kill()
        self.proc.wait()
        self.log.close()
        shutil.rmtree(self.tmp, ignore_errors=True)


def cookies(headers):
    """name -> (value, whole Set-Cookie line)"""
    out = {}
    for line in headers.get_all('Set-Cookie') or []:
        name, value = line.split(';')[0].split('=', 1)
        out[name] = (value, line)
    return out


def identity(mid):
    """What EtelID answers about a member made with add_member()."""
    row = sql('SELECT etel_id, full_name, phone, email, status FROM Etelid_etelid_members WHERE id=%d' % mid)[0]
    return dict(zip(('etel_id', 'full_name', 'phone', 'email', 'status'), row))


def default_providers(pretend, gemini=False):
    def prov(pid, name, on):
        return {'id': pid, 'name': name, 'enabled': on, 'keys': [
            {'id': pid[0] + '1', 'label': 'k1', 'key': 'TESTKEY-%s-abcdef123456' % pid, 'model': 'pretend-model',
             'base': pretend.url + '/' + pid, 'enabled': True, 'cooldown_until': None, 'last_error': None}]}
    return {'providers': [prov('gemini', 'Google Gemini', gemini), prov('kimi', 'Kimi', not gemini)],
            'priority': ['gemini', 'kimi']}


def setup_db():
    sql('DROP DATABASE IF EXISTS %s; CREATE DATABASE %s CHARACTER SET utf8mb4' % (DB, DB), db=None)
    sql("""CREATE TABLE Etelid_etelid_members (id INT AUTO_INCREMENT PRIMARY KEY, etel_id VARCHAR(20), fin VARCHAR(20),
        full_name VARCHAR(120), phone VARCHAR(20), email VARCHAR(120), status VARCHAR(20) DEFAULT 'active',
        pin_hash VARCHAR(255)) CHARACTER SET utf8mb4;
    CREATE TABLE Etelid_etelid_sessions (id INT AUTO_INCREMENT PRIMARY KEY, member_id INT, token VARCHAR(128),
        ip VARCHAR(60), ua VARCHAR(255), expires_at DATETIME);
    CREATE TABLE Etelid_etelid_companies (member_id INT, company_slug VARCHAR(40), company_name VARCHAR(80),
        role_at VARCHAR(40), UNIQUE KEY u (member_id, company_slug));
    CREATE TABLE Etelid_etelid_log (id INT AUTO_INCREMENT PRIMARY KEY, member_id INT, etel_id VARCHAR(20),
        event VARCHAR(60), detail VARCHAR(255))""")
    sql("""CREATE TABLE Etelid_etelai_facts (id INT AUTO_INCREMENT PRIMARY KEY, member_id INT NOT NULL,
        fact_key VARCHAR(64) NOT NULL, fact_value VARCHAR(500) NOT NULL, source VARCHAR(20) NOT NULL DEFAULT 'stated',
        updated_at DATETIME NOT NULL, UNIQUE KEY u (member_id, fact_key)) CHARACTER SET utf8mb4;
    CREATE TABLE Etelid_etelai_messages (id INT AUTO_INCREMENT PRIMARY KEY, member_id INT NOT NULL,
        project VARCHAR(40) NOT NULL DEFAULT 'unknown', role VARCHAR(10) NOT NULL, content TEXT NOT NULL,
        created_at DATETIME NOT NULL) CHARACTER SET utf8mb4""")


def add_member(mid, full_name, phone, token):
    sql("""INSERT INTO Etelid_etelid_members (id, etel_id, fin, full_name, phone, email, pin_hash) VALUES
        (%d, 'EG-2026-%05d', '4567%08d', '%s', '%s', 'member%d@example.test', 'x')""" % (mid, mid, mid, full_name, phone, mid))
    sql("INSERT INTO Etelid_etelid_sessions (member_id, token, expires_at) VALUES (%d, '%s', DATE_ADD(NOW(), INTERVAL 1 DAY))" % (mid, token))
    sql("INSERT INTO Etelid_etelid_companies VALUES (%d, 'etel-ride', 'Etel Ride Company', 'driver')" % mid)


def drop_db():
    sql('DROP DATABASE IF EXISTS %s' % DB, db=None)
