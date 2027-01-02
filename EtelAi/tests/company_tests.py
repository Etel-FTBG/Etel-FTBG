#!/usr/bin/env python3
"""The EtelGebeya and Etel-Madeya doors for ETEL AI, on a temporary database with a PRETEND EtelID.
The apps are copied to a temp folder; the repo is never changed."""
import json, os, re, shutil, subprocess, sys, tempfile, time, socket, hashlib, hmac, base64, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import REPO, DB_USER, DB_PASS, DB_HOST, KEYS, FAILS, check, sql, free_port

GDB = 'etelai_gebeya_%d' % os.getpid()
MDB = 'etelai_madeya_%d' % os.getpid()
PDB = 'etelai_pay_%d' % os.getpid()
ME, OTHER = 'EG-2026-00001', 'EG-2026-00002'
PEOPLE = {ME: {'etel_id': ME, 'status': 'active', 'phone': '+251911000111'},
          OTHER: {'etel_id': OTHER, 'status': 'active', 'phone': '+251911000222'},
          'EG-2026-00003': {'etel_id': 'EG-2026-00003', 'status': 'suspended', 'phone': '+251911000333'}}


def php_people():
    return '$p = json_decode(%s, true); return isset($p[$id]) ? array("ok" => true, "member" => $p[$id]) : null;' % (
        "'" + json.dumps(PEOPLE) + "'")


def sign(company, tool, args, member=ME, key=None, age=0, nonce=None):
    claims = {'m': member, 'c': company, 't': tool, 'n': nonce or os.urandom(16).hex(), 'ts': int(time.time()) - age,
              'h': hashlib.sha256(args.encode()).hexdigest()}
    part = base64.urlsafe_b64encode(json.dumps(claims).encode()).decode().rstrip('=')
    return part + '.' + hmac.new((key or KEYS[company]).encode(), part.encode(), hashlib.sha256).hexdigest()


class Server:
    def __init__(self, root):
        self.port = free_port()
        self.log = open(os.path.join(root, 'php.log'), 'w')
        env = dict(os.environ, ETELAI_PASS_KEY_MADEYA='', ETELAI_PASS_KEY_GEBEYA='')
        self.proc = subprocess.Popen(['php', '-d', 'log_errors=1', '-S', '127.0.0.1:%d' % self.port, '-t', root],
                                     stdout=self.log, stderr=self.log, env=env)
        for _ in range(100):
            try:
                socket.create_connection(('127.0.0.1', self.port), 0.2).close()
                return
            except OSError:
                time.sleep(0.05)

    def call(self, path, company, tool, args=None, body=None, **how):
        raw = json.dumps(args or {})
        if body is None:
            body = {'company': company, 'tool': tool, 'args': raw, 'pass': sign(company, tool, raw, **how)}
        req = urllib.request.Request('http://127.0.0.1:%d/%s' % (self.port, path), json.dumps(body).encode(),
                                     {'Content-Type': 'application/json'})
        try:
            with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=30) as r:
                code, text = r.status, r.read().decode()
        except urllib.error.HTTPError as e:
            code, text = e.code, e.read().decode()
        try:
            return code, json.loads(text), text
        except ValueError:
            return code, {}, text


def doors(s, path, company, tool):
    print('== %s: who may ask' % company)
    check('a good pass is answered', s.call(path, company, tool, {'query': 'shoe'})[0] == 200, s.call(path, company, tool, {'query': 'shoe'})[2][:300])
    raw = json.dumps({'query': 'shoe'})
    body = {'company': company, 'tool': tool, 'args': raw, 'pass': sign(company, tool, raw)}
    s.call(path, company, tool, body=body)
    check('a pass works once', s.call(path, company, tool, body=body)[0] == 401)
    check('an old pass is refused', s.call(path, company, tool, age=120)[0] == 401)
    check('another company\'s key is refused', s.call(path, company, tool, key=KEYS['ride'])[0] == 401)
    check('changed details are refused', s.call(path, company, tool, body=dict(body, args='{"query":"other"}', pass_=None))[0] == 401)
    check('no pass is refused', s.call(path, company, tool, body={'company': company, 'tool': tool, 'args': '{}'})[0] == 401)
    check('a suspended member is refused', s.call(path, company, tool, {'query': 'shoe'}, member='EG-2026-00003')[0] == 403)
    check('an unknown member is refused', s.call(path, company, tool, {'query': 'shoe'}, member='EG-2026-09999')[0] == 401)


def gebeya(tmp):
    root = os.path.join(tmp, 'g')
    shutil.copytree(os.path.join(REPO, 'EtelGebeya', 'api'), os.path.join(root, 'EtelGebeya', 'api'))
    with open(os.path.join(root, 'EtelGebeya', '.env'), 'w') as f:
        f.write('DB_HOST=%s\nDB_NAME=%s\nDB_USER=%s\nDB_PASS=%s\nETELAI_PASS_KEY_GEBEYA=%s\n' % (DB_HOST, GDB, DB_USER, DB_PASS, KEYS['gebeya']))
    with open(os.path.join(root, 'EtelGebeya', 'api', 'etelid_service_bridge.php'), 'w') as f:
        f.write('<?php function eg_etelid_post($path, $b) { $id = $b["identifier"]; %s }' % php_people())
    sql('DROP DATABASE IF EXISTS `%s`; CREATE DATABASE `%s` CHARACTER SET utf8mb4' % (GDB, GDB), db=None)
    sql("""CREATE TABLE users (id INT AUTO_INCREMENT PRIMARY KEY, full_name VARCHAR(90), phone VARCHAR(30));
      CREATE TABLE sellers (id INT PRIMARY KEY, store_name VARCHAR(90), city VARCHAR(60));
      CREATE TABLE products (id INT AUTO_INCREMENT PRIMARY KEY, seller_id INT, name_en VARCHAR(200), name_am VARCHAR(200) DEFAULT '', slug VARCHAR(200),
        description_en TEXT, description_am TEXT, price DECIMAL(12,2), stock_qty INT, status VARCHAR(20), sales_count INT DEFAULT 0);
      CREATE TABLE orders (id INT AUTO_INCREMENT PRIMARY KEY, order_ref VARCHAR(20), user_id INT, delivery_name VARCHAR(90), delivery_phone VARCHAR(20),
        delivery_address VARCHAR(200), total_amount DECIMAL(12,2), status VARCHAR(20), created_at DATETIME);
      CREATE TABLE order_items (id INT AUTO_INCREMENT PRIMARY KEY, order_id INT, product_name VARCHAR(200), quantity INT);
      INSERT INTO users VALUES (1,'Sample Buyer','0911000111'), (2,'Other Buyer','+251911000222');
      INSERT INTO sellers VALUES (1,'Sample Shop','Hawassa');
      INSERT INTO products (seller_id,name_en,slug,price,stock_qty,status) VALUES (1,'Black leather shoe','black-leather',1850,3,'active'),
        (1,'Black sport shoe','black-sport',1600,0,'active'), (1,'Black old shoe','black-old',900,9,'removed'), (1,'Black dear shoe','black-dear',5000,2,'active');
      INSERT INTO orders (order_ref,user_id,delivery_name,delivery_phone,delivery_address,total_amount,status,created_at) VALUES
        ('EG-MINE',1,'Sample Buyer','0911000111','Secret street 1',1850,'packed','2027-01-01 10:00:00'),
        ('EG-OTHERS',2,'Other Buyer','0911000222','Other street 2',999,'new','2027-01-01 11:00:00');
      INSERT INTO order_items (order_id,product_name,quantity) VALUES (1,'Black leather shoe',1), (2,'Lamp',1)""", db=GDB)
    s = Server(root)
    p = 'EtelGebeya/api/ai.php'
    try:
        doors(s, p, 'gebeya', 'shop_search')
        print('== gebeya: what it says')
        code, r, text = s.call(p, 'gebeya', 'shop_search', {'query': 'black shoe', 'max_price': 2000})
        names = [x['name'] for x in r.get('data', {}).get('products', [])]
        check('only published products that are really in stock, under the price', names == ['Black leather shoe'], (code, text[:300]))
        check('with price, stock and shop', r['data']['products'][0]['stock'] == 3 and r['data']['products'][0]['shop'] == 'Sample Shop', r)
        code, r, text = s.call(p, 'gebeya', 'shop_search', {'query': "%' OR 1=1 --"})
        check('strange words find nothing', code == 200 and r['data']['products'] == [], text[:200])
        code, r, text = s.call(p, 'gebeya', 'shop_orders')
        check('my own orders only', [o['code'] for o in r['data']['orders']] == ['EG-MINE'], text[:300])
        check('no name, phone or address comes out', not any(x in text for x in ('Buyer', '0911000111', 'Secret street')), text)
        code, r, _ = s.call(p, 'gebeya', 'delete_everything')
        check('no other tool exists', code == 404, code)
        check('no account was created', sql('SELECT COUNT(*) FROM users', db=GDB)[0][0] == '2')
    finally:
        s.proc.terminate()


def madeya(tmp):
    root = os.path.join(tmp, 'm')
    app = os.path.join(root, 'Etel-Madeya')
    for d in ('api', 'includes'):
        shutil.copytree(os.path.join(REPO, 'EtelMadeya', d), os.path.join(app, d))
    c = open(os.path.join(app, 'includes', 'config.php'), encoding='utf-8').read()
    for k, v in (('DB_HOST', DB_HOST), ('DB_NAME', MDB), ('DB_USER', DB_USER), ('DB_PASS', DB_PASS)):
        c = re.sub(r"(?m)^define\('%s', '[^']*'\)" % k, lambda m: "define('%s', '%s')" % (k, v), c)
    c += "\ndefine('ETELAI_PASS_KEY_MADEYA', '%s');\n" % KEYS['madeya']
    open(os.path.join(app, 'includes', 'config.php'), 'w', encoding='utf-8').write(c)
    with open(os.path.join(app, 'includes', 'etelid_bridge.php'), 'w') as f:
        f.write('<?php function etelid_bridge_service_call($path, $b) { $id = $b["identifier"]; %s } '
                'function etelid_bridge_normalize_phone($p) { return substr(preg_replace("/\\D+/", "", (string)$p), -9); }' % php_people())
    sql('DROP DATABASE IF EXISTS `%s`; CREATE DATABASE `%s` CHARACTER SET utf8mb4' % (MDB, MDB), db=None)
    for name in ('database.sql', 'migration_add_etelid_sso.sql', 'migration_add_driver_vehicles.sql'):
        text = open(os.path.join(REPO, 'EtelMadeya', name), encoding='utf-8').read().replace('`Etel-Madeya`', '`%s`' % MDB)
        text = re.sub(r'(?m)^(CREATE DATABASE|USE )[^;]*;', '', text)
        subprocess.run(['mysql'] + os.environ.get('MYSQL_ADMIN_ARGS', '-uroot').split() + ['--default-character-set=utf8mb4', MDB],
                       input=text, text=True, check=True, capture_output=True)
    vt = sql('SELECT id FROM vehicle_types ORDER BY id LIMIT 1', db=MDB)[0][0]
    sql("INSERT INTO controllers (id, full_name, station_name, station_address, username, password) VALUES (900,'Staff Person','Sample Station','Hawassa','s900','x')", db=MDB)
    s = Server(root)
    p = 'Etel-Madeya/api/ai.php'
    try:
        doors(s, p, 'madeya', 'fuel_my_cars')
        s.call(p, 'madeya', 'fuel_my_cars')   # makes the saved-cars table
        for i, plate in enumerate(('3-B-11111', '3-B-22222', '3-B-33333')):
            sql("INSERT INTO queue (controller_id, vehicle_type_id, plate_number, plate_parity, token, queue_type, status, batch_id, registered_at) "
                "VALUES (900, %s, '%s', 'odd', 't%d', 'normal', 'queued', 1, DATE_SUB(NOW(), INTERVAL %d MINUTE))" % (vt, plate, i, 30 - i), db=MDB)
        sql("INSERT INTO driver_saved_cars (member_key, plate_number, vehicle_type_id, created_at) VALUES ('251911000111','3-B-22222',%s,NOW()), ('251911000222','3-B-33333',%s,NOW())" % (vt, vt), db=MDB)
        print('== madeya: what it says')
        code, r, text = s.call(p, 'madeya', 'fuel_my_cars')
        cars = r.get('data', {}).get('cars', [])
        check('my own saved cars only, with the queue place', [c['plate'] for c in cars] == ['3-B-22222'] and cars[0]['queue']['position'] == 2, (code, text[:400]))
        code, r, text = s.call(p, 'madeya', 'fuel_place')
        d = r.get('data', {})
        check('my car\'s place, the same as Check Position says', d.get('places') and d['places'][0]['position'] == 2 and d['places'][0]['station'] == 'Sample Station', text[:300])
        code, r, _ = s.call(p, 'madeya', 'fuel_place', {'plate': '33333'})
        check('a typed plate is looked up by the same code', r['data']['places'][0]['position'] == 3, r)
        check('no station staff, phone or driver name comes out', 'driver' not in text and '0911' not in text, text)
        check('nothing in the queue changed', sql("SELECT COUNT(*) FROM queue WHERE status='queued'", db=MDB)[0][0] == '3')
    finally:
        s.proc.terminate()


def pay(tmp):
    root = os.path.join(tmp, 'p')
    app = os.path.join(root, 'Etel.Pay', 'wallet', 'api')
    os.makedirs(app)
    for f in ('ai.php', 'ai_pass.php', 'config.php'):
        shutil.copy(os.path.join(REPO, 'Etel.Pay', 'wallet', 'api', f), app)
    idport = free_port()
    stub = os.path.join(tmp, 'etelid')
    os.makedirs(os.path.join(stub, 'service'))
    with open(os.path.join(stub, 'service', 'resolve'), 'w') as f:
        f.write('x')
    with open(os.path.join(stub, 'router.php'), 'w') as f:
        f.write('<?php $id = json_decode(file_get_contents("php://input"), true)["identifier"]; function r($id) { %s } echo json_encode(r($id) ?: array());' % php_people())
    idp = subprocess.Popen(['php', '-S', '127.0.0.1:%d' % idport, os.path.join(stub, 'router.php')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    c = open(os.path.join(app, 'config.php'), encoding='utf-8').read()
    for k, v in (('EP_DB_HOST', DB_HOST), ('EP_DB_NAME', PDB), ('EP_DB_USER', DB_USER), ('EP_DB_PASS', DB_PASS),
                 ('ETELID_SERVICE_KEY', 'test'), ('ETELID_SERVICE_URL', 'http://127.0.0.1:%d' % idport)):
        c = re.sub(r"(?m)^define\('%s',\s*'[^']*'\)" % k, lambda m: "define('%s', '%s')" % (k, v), c)
    c += "\ndefine('ETELAI_PASS_KEY_PAY', '%s');\n" % KEYS['pay']
    open(os.path.join(app, 'config.php'), 'w', encoding='utf-8').write(c)
    sql('DROP DATABASE IF EXISTS `%s`; CREATE DATABASE `%s` CHARACTER SET utf8mb4' % (PDB, PDB), db=None)
    sql("""CREATE TABLE Etelpay_ep_users (id INT AUTO_INCREMENT PRIMARY KEY, phone VARCHAR(20), full_name VARCHAR(90), balance_etb DECIMAL(14,2),
        balance_usd DECIMAL(14,2), status VARCHAR(20));
      INSERT INTO Etelpay_ep_users (phone,full_name,balance_etb,balance_usd,status) VALUES ('+251911000111','Sample One',1250,0,'active'),
        ('+251911000222','Sample Two',999999,0,'active')""", db=PDB)
    s = Server(root)
    p = 'Etel.Pay/wallet/api/ai.php'
    try:
        time.sleep(0.3)
        doors(s, p, 'pay', 'balance')
        print('== pay: what it says')
        code, r, text = s.call(p, 'pay', 'balance')
        check('my own balance only', code == 200 and r['data'] == {'has_wallet': True, 'balance_etb': 1250, 'balance_usd': 0, 'status': 'active'}, text)
        for tool in ('send', 'transfer', 'topup', 'history'):
            check('there is no tool "%s"' % tool, s.call(p, 'pay', tool, {'amount': 5})[0] == 404)
        check('no money moved', sql('SELECT SUM(balance_etb) FROM Etelpay_ep_users', db=PDB)[0][0] == '1001249.00')
        sql("INSERT INTO Etelpay_ep_users (phone,balance_etb,balance_usd,status) VALUES ('0911000111',5,0,'active')", db=PDB)
        check('two wallets for one phone: do not guess', s.call(p, 'pay', 'balance')[0] == 409)
    finally:
        s.proc.terminate()
        idp.terminate()


def main():
    tmp = tempfile.mkdtemp(prefix='etelai_co_')
    try:
        for part in (gebeya, madeya, pay):
            try:
                part(tmp)
            except Exception as e:  # a broken answer is a failure, keep going
                check('%s ran without a crash' % part.__name__, False, repr(e))
    finally:
        sql('DROP DATABASE IF EXISTS `%s`; DROP DATABASE IF EXISTS `%s`; DROP DATABASE IF EXISTS `%s`' % (GDB, MDB, PDB), db=None)
        shutil.rmtree(tmp, ignore_errors=True)
    print('\n%d failed' % len(FAILS))
    return 1 if FAILS else 0


if __name__ == '__main__':
    sys.exit(main())
