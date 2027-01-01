"""Digital agreements: closed by default, the owner opens one, a person signs it, the copy is kept, another person cannot read it."""
import json, urllib.request, base64, random, zlib, struct, os
import etel_test_db as t

ADMIN_PASSWORD = "admin1234"   # the demo admin of api/seeds/admin_demo_accounts.sql (test database only)
BASE = 'http://127.0.0.1:%s/api/boot.php' % os.environ.get('PORT', '8765')

def api(action, token=None, **body):
    body['action'] = action
    h = {'Content-Type': 'application/json'}
    if token: h['Authorization'] = 'Bearer ' + token
    try:
        with urllib.request.urlopen(urllib.request.Request(BASE, json.dumps(body).encode(), h)) as r: return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, json.load(e)

def check(name, ok, extra=''):
    print(('ok   ' if ok else 'FAIL ') + name, '' if ok else extra)
    if not ok: check.bad = True
check.bad = False

def png():
    def ch(k, d): return struct.pack('>I', len(d)) + k + d + struct.pack('>I', zlib.crc32(k + d))
    return 'data:image/png;base64,' + base64.b64encode(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', 1, 1, 8, 0, 0, 0, 0)) + ch(b'IDAT', zlib.compress(b'\0\0')) + ch(b'IEND', b'')).decode()

def register(n):
    phone = '09%08d' % random.randrange(10 ** 8)
    s, j = api('register', name='Agreement Test %s' % n, phone=phone, password='Str0ng!pass%s' % n)
    assert j.get('success'), j
    return j['data']['token'], phone

def admin_token():
    s, j = api('login', phone='0900000000', password=ADMIN_PASSWORD)
    return j.get('data', {}).get('token')

t.run_sql("DROP TABLE IF EXISTS agreement_signatures")
t.run_sql("DROP TABLE IF EXISTS agreement_settings")
tok, phone = register(1)
other, _ = register(2)
s, j = api('agreement_mine', tok)
check('nothing is shown before the owner opens it', j.get('success') and j['data']['agreements'] == [], j)
s, j = api('agreement_sign', tok, key='rider', version='x')
check('cannot sign a closed agreement', s == 403, (s, j))
s, j = api('admin_agreement_save', tok, on={'rider': 1})
check('a customer cannot change the settings', s == 403, (s, j))
adm = admin_token()
check('admin sign-in', bool(adm))
s, j = api('admin_agreement_save', adm, on={'service_giver': 1})
check('shop agreement stays closed without a commission', s == 422, (s, j))
s, j = api('admin_agreement_save', adm, on={'rider': 1}, values={'notice_days': 7})
check('owner opens the rider agreement', j.get('success'), j)
s, j = api('agreement_get', tok, key='rider')
doc = j['data']['doc']
check('text is filled, no {placeholders}', '{' not in doc['text'] and '7 days' in doc['text'], doc['text'][:200])
s, j = api('agreement_get', tok, key='driver')
check('a customer cannot open the driver agreement', s == 404, (s, j))
good = dict(key='rider', version=doc['version'], full_name='Test Person', id_number='FAN12345', address='Tabor, Hawassa', agree=1, signature=png(), phone='0000')
for name, change, code in [('no signature', {'signature': ''}, 422), ('not agreed', {'agree': 0}, 422), ('no name', {'full_name': ''}, 422), ('old text', {'version': 'abc'}, 409)]:
    s, j = api('agreement_sign', tok, **dict(good, **change))
    check('refused: ' + name, s == code, (s, j))
s, j = api('agreement_sign', tok, **good)
check('signed', j.get('success'), j)
sid = j.get('data', {}).get('id', 0)
s, j = api('agreement_sign', tok, **good)
check('signing twice keeps one record', j.get('data', {}).get('id') == sid, j)
s, j = api('agreement_copy', tok, id=sid)
c = j.get('data', {}).get('copy', {})
check('own copy, phone from the account', c.get('fields', {}).get('phone', '')[-8:] == phone[-8:] and c.get('text') == doc['text'], c.get('fields'))
s, j = api('agreement_copy', other, id=sid)
check('another person cannot read it', s == 404, (s, j))
api('admin_agreement_save', adm, values={'notice_days': 30})
s, j = api('agreement_mine', tok)
check('a changed text asks to sign again', j['data']['agreements'][0]['signed'] is False, j)
s, j = api('admin_agreement_copy', adm, id=sid)
check('the old signed copy is unchanged', '7 days' in j.get('data', {}).get('copy', {}).get('text', ''), j)
t.run_sql("DROP TABLE IF EXISTS agreement_signatures")
t.run_sql("DROP TABLE IF EXISTS agreement_settings")
# an account with another main role (an admin who also owns a shop) signs for the shop it owns
cust, cphone = register(3)
keys = lambda tk: sorted(a['key'] for a in api('agreement_mine', tk)[1]['data']['agreements'])
s, j = api('admin_agreement_save', adm, on={'service_giver': 1}, values={'shop_commission': '2'})
check('owner opens the shop agreement', j.get('success'), j)
check('someone without a shop does not get the shop agreement', 'service_giver' not in keys(cust), keys(cust))
t.run_sql("INSERT INTO service_givers (user_id, service_giver_code, business_name) SELECT id, CONCAT('SG-T', id), 'Own Shop' FROM users WHERE phone = '%s'" % cphone)
check('a shop owner with another main role gets it', 'service_giver' in keys(cust), keys(cust))
s, j = api('agreement_get', cust, key='service_giver')
check('and can open it, with the commission filled in', j.get('success') and '2%' in j['data']['doc']['text'], (s, j))
raise SystemExit(1 if check.bad else 0)
