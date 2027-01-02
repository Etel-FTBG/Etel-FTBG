"""A4: ETEL Pay balance, EtelID card, the switches, saved facts and delete. Run from server_test.py."""


def me(app, action, tok=None, **more):
    code, r, _ = app.call('me.php', dict(more, action=action), TOK1 if tok is None else tok)
    return code, r.get('data') or {}, r.get('error', '')


def count(table, mid=1):
    return int(sql('SELECT COUNT(*) FROM Etelid_etelai_%s WHERE member_id=%d' % (table, mid))[0][0])


def t_pay(app, p):
    section('ETEL Pay: off until the member turns it on; the amount never reaches the AI')
    reset(p)
    sql('DELETE FROM Etelid_etelai_prefs') if sql("SHOW TABLES LIKE 'Etelid_etelai_prefs'") else None
    code, d, _ = me(app, 'get')
    check('at the start everything is on but ETEL Pay', code == 200 and d['uses']['pay'] is False
          and all(d['uses'][n] for n in ('ride', 'delivery', 'gebeya', 'madeya', 'id')), (code, d))
    cards, _ = ask(app, p, 'get_balance', {})
    check('while off: the AI is not offered it, and Pay is not asked', 'get_balance' not in offered(p) and p.calls == [] and cards == [], (offered(p), p.calls))
    me(app, 'use', name='pay', on=True)
    reset(p)
    cards, r = ask(app, p, 'get_balance', {}, text='how much is in my wallet?')
    c = p.calls[0] if p.calls else {}
    check('turned on: a signed call to Pay', c.get('company') == 'pay' and c.get('good') and c.get('tool') == 'balance', c)
    check('the card has the amount, for the screen', cards and cards[0]['type'] == 'balance' and cards[0]['balance_etb'] == 48731.55, cards)
    check('the AI is never told the amount', '48731' not in ''.join(p.ai) and '48,731' not in ''.join(p.ai), '')
    p.script = ['Anything else?']
    app.chat('thanks', token=TOK1)
    stored = str(sql('SELECT content FROM Etelid_etelai_messages')) + str(sql('SELECT details, result FROM Etelid_etelai_cards') or '')
    check('the amount is not stored, not even for the next question', '48731' not in stored and '48731' not in ''.join(p.ai))
    me(app, 'use', name='pay', on=False)
    p.calls = []
    ask(app, p, 'get_balance', {})
    check('turned off again: nothing asked', p.calls == [], p.calls)
    check('another member is still off', me(app, 'get', tok=TOK2)[1]['uses']['pay'] is False)


def t_uses(app, p):
    section('Turning a company off stops everything for it')
    reset(p)
    cards, _ = ask(app, p, 'book_ride', {'distance_km': 3, 'vehicle_type': 'bajaj'})
    card = cards[0]
    me(app, 'use', name='ride', on=False)
    p.calls = []
    code, _, err, _ = act(app, 'confirm', card)
    check('an old card does nothing after', code == 409 and 'Privacy' in err and p.calls == [], (code, err, p.calls))
    code, d, _, _ = act(app, 'now')
    check('and it is not on the home screen', d.get('trip') is None and 'ride_status' not in tools_called(p), d)
    reset(p)
    ask(app, p, 'get_ride_prices', {'distance_km': 3})
    check('and not offered in the chat', 'get_ride_prices' not in offered(p) and 'order_food' in offered(p) and p.calls == [], offered(p))
    me(app, 'use', name='ride', on=True)
    check('an unknown switch is refused', me(app, 'use', name='money', on=True)[0] == 400)
    check('a visitor cannot', me(app, 'get', tok={})[0] == 401)
    check('without the check value nothing changes', app.call('me.php', {'action': 'delete_all'}, {'Cookie': TOK1['Cookie'], 'Origin': TOK1['Origin']})[0] == 403)
    r = app.http('me.php?action=delete_all', headers={'Cookie': TOK1['Cookie']})
    check('opening an address deletes nothing', r[0] == 405, r[0])


def t_idcard(app, p):
    section('The EtelID card')
    reset(p)
    fin, phone, etel = sql('SELECT fin, phone, etel_id FROM Etelid_etelid_members WHERE id=1')[0]
    cards, r = ask(app, p, 'get_id_card', {})
    c = cards[0] if cards else {}
    check('name, EtelID number, for the screen', c.get('type') == 'idcard' and c.get('name') == 'Abel Tesfaye' and c.get('etel_id') == etel, cards)
    check('no FIN and no phone on it', fin and fin not in r[2] and phone not in r[2])
    check('the AI gets none of it', not any(x in ''.join(p.ai) for x in (fin, etel, 'Tesfaye', phone)), '')
    check('no company is called', p.calls == [])


def t_memory(app, p):
    section('What it remembers: see, delete one, delete everything')
    reset(p)
    fin = sql('SELECT fin FROM Etelid_etelid_members WHERE id=1')[0][0]
    me(app, 'delete_all')
    for words in ('remember I do not eat meat on Wednesday', 'remember my shop is near the lake', 'remember my number is ' + fin):
        app.chat(words, token=TOK1)
    app.chat('remember I like tea', token=TOK2)
    code, d, _ = me(app, 'get')
    facts = {f['text']: f for f in d.get('facts', [])}
    check('each saved fact, with its date', 'I do not eat meat on Wednesday' in facts and len(d['facts']) == 3 and facts['I do not eat meat on Wednesday']['day'][:2] == '20', d)
    check('the FIN is not kept', fin not in str(d) and fin not in str(sql('SELECT fact_value, fact_key FROM Etelid_etelai_facts')), d)
    key = facts['my shop is near the lake']['key']
    check('another member cannot delete it', me(app, 'forget', tok=TOK2, key=key)[0] == 404 and count('facts') == 3)
    check('delete one', me(app, 'forget', key=key)[0] == 200 and count('facts') == 2)
    cards, _ = ask(app, p, 'book_ride', {'distance_km': 3, 'vehicle_type': 'bajaj'})
    check('there is a chat and a card before', count('messages') > 0 and count('conversations') > 0 and count('cards') > 0)
    check('delete everything', me(app, 'delete_all')[0] == 200)
    left = [count(t) for t in ('messages', 'conversations', 'facts', 'cards')]
    check('chats, facts and cards are gone', left == [0, 0, 0, 0], left)
    check('the other member keeps theirs', count('facts', 2) == 1)
    check('the switches stay', me(app, 'get')[1]['uses']['ride'] is True)


def t_old(app, p):
    section('Old chats are deleted after 90 days (a setting)')
    reset(p)
    me(app, 'delete_all')
    app.chat('an old question', token=TOK1)
    app.chat('remember I like coffee', token=TOK1)
    sql("UPDATE Etelid_etelai_messages SET created_at=DATE_SUB(NOW(), INTERVAL 100 DAY) WHERE member_id=1")
    sql("UPDATE Etelid_etelai_conversations SET updated_at=DATE_SUB(NOW(), INTERVAL 100 DAY) WHERE member_id=1")
    sql("DELETE FROM Etelid_etelai_settings WHERE name='cleaned_on'")
    sql("REPLACE INTO Etelid_etelai_settings VALUES ('keep_days','120',NOW())")
    d = me(app, 'get')[1]
    check('kept while inside the setting', count('messages') > 0 and d['keep_days'] == 120, d)
    sql("DELETE FROM Etelid_etelai_settings WHERE name IN ('cleaned_on','keep_days')")
    d = me(app, 'get')[1]
    check('after 90 days the chat goes', d['keep_days'] == 90 and count('messages') == 0 and count('conversations') == 0, (count('messages'), d['keep_days']))
    check('a saved fact stays', count('facts') == 1)
