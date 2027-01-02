def offered(p):
    return [t['function']['name'] for t in json.loads(p.ai[0]).get('tools', [])]


def ask(app, p, tool, args, text='please', tok=None):
    p.script = [{'tool': tool, 'args': args}, 'Please look at the card.']
    r = app.chat(text, token=TOK1 if tok is None else tok, pickup_lat=7.06, pickup_lng=38.47, conversation_id=None)
    return r[1].get('data', {}).get('cards') or [], r


def act(app, action, card=None, tok=None, **more):
    body = dict(more, action=action)
    if card:
        body['id'] = card['id']
    code, r, text = app.call('card.php', body, TOK1 if tok is None else tok)
    return code, r.get('data') or {}, r.get('error', ''), text


def tools_called(p):
    return [c['tool'] for c in p.calls]


def card_of(p, app):
    cards, _ = ask(app, p, 'book_ride', {'distance_km': 3, 'vehicle_type': 'bajaj'})
    p.calls = []
    return cards[0]


def t_words_never_act(app, p):
    section('Words never book, order or cancel')
    for tool, args, kind in (('book_ride', {'distance_km': 3, 'vehicle_type': 'bajaj'}, 'ride'),
                             ('order_food', {'items': [{'name': 'shiro', 'quantity': 2}]}, 'order'),
                             ('cancel_ride', {}, 'cancel')):
        reset(p)
        cards, r = ask(app, p, tool, args)
        check(kind + ': the AI only gets a card made', cards and cards[0]['type'] == kind and cards[0]['can_confirm'], r[:2])
        for words in ('yes', 'confirm, do it now', 'eshi', 'awo'):
            p.script = [{'tool': tool, 'args': args}, 'Look at the card.']
            app.chat(words, token=TOK1, pickup_lat=7.06, pickup_lng=38.47)
        done = [t for t in tools_called(p) if t in ('ride_book', 'order_place', 'ride_cancel')]
        check(kind + ': saying yes does nothing', done == [], done)
        check(kind + ': the AI is told nothing happened yet', 'Nothing is done yet' in ''.join(p.ai), '')


def t_confirm(app, p):
    section('The Confirm button')
    reset(p)
    cards, r = ask(app, p, 'book_ride', {'distance_km': 3, 'vehicle_type': 'bajaj'})
    card = cards[0]
    check('the card shows the price and where', card['fare'] == 85 and card['destination'] == 'Sample Lake Hotel' and card['hold_seconds'] > 200, card)
    check('the price hold stays on the server', 'SECRET-QUOTE-TOKEN' not in r[2] and 'SECRET-QUOTE-TOKEN' not in ''.join(p.ai))
    c = p.calls[0]
    claims = c['claims']
    check('the pass is signed with that company\'s key, for that tool', c['good'] and c['company'] == 'ride' and claims['t'] == 'ride_price', c)
    check('the pass names the Etel-ID, is fresh and has a random number', claims['m'] == 'EG-2026-00001'
          and abs(claims['ts'] - time.time()) < 30 and len(claims['n']) == 32, claims)
    check('no session key or phone goes to the company', TOK1['Cookie'].split('=')[1] not in c['raw'] and PHONE1[1:] not in c['raw'], c['raw'])
    p.calls = []
    code, _, err, _ = act(app, 'confirm', card, tok=TOK2)
    check('another member cannot press it', code == 404 and p.calls == [], (code, err))
    code, _, _, _ = act(app, 'confirm', card, tok={})
    check('a visitor cannot', code == 401 and p.calls == [], code)
    code, _, _, _ = act(app, 'confirm', card, tok={'Cookie': TOK1['Cookie'], 'Origin': TOK1['Origin']})
    check('without the check value it does nothing', code == 403 and p.calls == [], code)
    r = app.http('card.php?action=confirm&id=' + card['id'], headers={'Cookie': TOK1['Cookie']})
    check('opening an address does nothing', r[0] == 405 and p.calls == [], r[0])
    p.slow = 1.0
    got = []
    threads = [threading.Thread(target=lambda: got.append(act(app, 'confirm', card))) for _ in range(3)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    p.slow = 0
    check('fast clicks make one booking', tools_called(p).count('ride_book') == 1, tools_called(p))
    b = [c for c in p.calls if c['tool'] == 'ride_book'][0]['args']
    check('booked exactly as on the card', b['fare'] == 85 and b['quote_token'] == 'SECRET-QUOTE-TOKEN' and b['vehicle_type'] == 'bajaj'
          and b['distance_km'] == 3.2, b)
    won = [g for g in got if g[1].get('state') == 'done' and g[1].get('trip')]
    check('the winner gets the trip card with the driver and PIN', won and won[0][1]['trip']['pin'] == '4821', got)
    p.calls = []
    code, d, _, _ = act(app, 'confirm', card)
    check('pressing again later books nothing more', p.calls == [] or 'ride_book' not in tools_called(p), tools_called(p))
    check('and says it is done', d.get('state') == 'done', d)

    reset(p)
    card = card_of(p, app)
    sql("UPDATE Etelid_etelai_cards SET expires_at = DATE_SUB(NOW(), INTERVAL 1 SECOND) WHERE id='%s'" % card['id'])
    code, d, err, _ = act(app, 'confirm', card)
    check('an old card does nothing', p.calls == [] and code == 409 and err, (code, err))

    card = card_of(p, app)
    p.company = {'ride_book': {'price_changed': True, 'fare': 99, 'quote_token': 'NEW', 'hold_seconds': 240}}
    code, d, _, _ = act(app, 'confirm', card)
    new = d.get('card') or {}
    check('a changed price makes a new card to press again', d.get('changed') is True and new.get('fare') == 99 and new.get('id') != card['id'], d)
    p.calls = []
    p.company = {}
    check('the old card is closed', act(app, 'confirm', card)[0] == 409 and p.calls == [])
    act(app, 'confirm', new)
    check('the new card books at the new price', p.calls and p.calls[0]['args']['fare'] == 99, p.calls[:1])

    card = card_of(p, app)
    p.company = {'ride_book': (409, 'You already have an active ride. Cancel it first.')}
    code, d, err, _ = act(app, 'confirm', card)
    check('the company\'s refusal is shown in its words', code == 409 and 'already have an active ride' in err, (code, err))

    card = card_of(p, app)
    p.company = {'ride_book': 'garbage'}
    code, d, err, _ = act(app, 'confirm', card)
    check('no clear answer: say so, and do not try again', d.get('state') == 'unknown', (code, d, err))
    p.company = {}
    p.calls = []
    act(app, 'confirm', card)
    check('no second try by itself', p.calls == [], p.calls)

    card = card_of(p, app)
    code, d, _, _ = act(app, 'dismiss', card)
    check('"Not now" closes the card', code == 200 and act(app, 'confirm', card)[0] == 409 and p.calls == [], d)


def t_other_cards(app, p):
    section('Vehicle choice, trip, cancel and order cards')
    reset(p)
    cards, _ = ask(app, p, 'get_ride_prices', {'destination_name': 'the lake'})
    o = cards[0] if cards else {}
    check('prices for every vehicle on one card', o.get('type') == 'ride_options' and len(o.get('options', [])) == 2 and not o.get('can_confirm'), cards)
    p.calls = []
    check('a vehicle that is not on the card is refused', act(app, 'choose', o, vehicle='rocket')[0] == 400 and p.calls == [])
    code, d, _, _ = act(app, 'choose', o, vehicle='bajaj')
    check('tapping a vehicle makes the confirm card', d.get('card', {}).get('type') == 'ride' and tools_called(p) == ['ride_price'], d)
    check('an options card cannot be confirmed', act(app, 'confirm', o)[0] == 409)

    p.calls = []
    code, d, _, text = act(app, 'trip')
    check('the trip card for my own screen', d.get('trip', {}).get('driver', {}).get('plate') == '3-B 45218', d)
    code, d, _, _ = act(app, 'now')
    check('the home screen: ride and order now', d.get('trip') and d.get('order', {}).get('code') == 'ETD-TEST01', d)
    code, d, _, _ = act(app, 'share')
    check('a share link', d.get('path', '').startswith('/delivery/ride/share.html'), d)
    code, d, _, _ = act(app, 'cancel')
    c = d.get('card', {})
    check('"Cancel ride" asks first', c.get('type') == 'cancel' and c.get('can_confirm') and 'ride_cancel' not in tools_called(p), d)
    p.calls = []
    act(app, 'confirm', c)
    check('then cancels that ride in that state', p.calls[0]['tool'] == 'ride_cancel'
          and p.calls[0]['args'] == {'ride_id': 41, 'status': 'accepted'}, p.calls)

    reset(p)
    p.script = [{'tool': 'get_ride_status', 'args': {}}, 'Your driver is coming.']
    app.chat('where is my ride?', token=TOK1, conversation_id=None)
    sent = ''.join(p.ai)
    check('the AI is told the state but not the driver, plate or PIN', 'accepted' in sent
          and not any(x in sent for x in ('OtherPerson', '911222333', '45218', '4821')), '')

    reset(p)
    cards, _ = ask(app, p, 'order_food', {'items': [{'name': 'shiro', 'quantity': 2}]})
    o = cards[0]
    check('the order card shows shop, items, delivery and total', o['shop'] == 'Sample Kitchen' and o['total'] == 295 and o['delivery_fee'] == 45, o)
    check('the order card is paid by cash', o['payment_method'] == 'cash')
    p.calls = []
    p.company = {'order_place': {'price_changed': True, 'shop': 'Sample Kitchen', 'items': [], 'subtotal': 250,
                                 'delivery_fee': 45, 'service_charge': 10, 'total': 305, 'payment_method': 'cash'}}
    code, d, _, _ = act(app, 'confirm', o)
    check('a changed total is shown again', d.get('changed') is True and d['card']['total'] == 305, d)
    p.company = {}
    code, d, _, _ = act(app, 'confirm', d['card'])
    check('and ordered only after the new Confirm', d.get('state') == 'done' and d.get('order', {}).get('code') == 'ETD-TEST01', d)

    reset(p)
    p.company = {'find_items': {'items': [], 'choose': [{'asked': 'chicken', 'choices': [{'item_id': 1, 'name': 'Chicken A', 'price': 1, 'shop': 's'}]}]}}
    cards, _ = ask(app, p, 'order_food', {'items': [{'name': 'chicken'}]})
    check('an unclear item makes no card; the AI asks', cards == [] and 'Chicken A' in ''.join(p.ai) and 'order_quote' not in tools_called(p), cards)
    reset(p)
    p.company = {'order_quote': (400, 'Sample Kitchen is closed now.')}
    cards, _ = ask(app, p, 'order_food', {'items': [{'name': 'shiro'}]})
    check('a closed shop makes no card and says why', cards == [] and 'is closed now' in ''.join(p.ai), cards)
    p.calls = []
    ask(app, p, 'book_ride', {'distance_km': 3})
    check('no vehicle said: show the choices, not a booking card', tools_called(p)[-1] == 'ride_options', tools_called(p))
    p.script = [{'tool': 'book_ride', 'args': {'distance_km': 3, 'vehicle_type': 'bajaj'}}, 'x']
    p.calls = []
    app.chat('book', token=TOK1, conversation_id=None)
    check('without a location nothing is asked of the company', p.calls == [], p.calls)
    p.calls = []
    ask(app, p, 'book_ride', {'distance_km': 3}, tok={})
    check('a visitor gets no company tools', p.calls == [] and 'tools' not in json.loads(p.ai[-1]), p.calls)


def t_helper(app, p):
    section('The small helper inside other apps cannot show cards yet')
    reset(p)
    app.chat('a ride please', token=TOK1, cards=None, pickup_lat=7.06, pickup_lng=38.47)
    check('so it gets no company tools (until step A5)', 'tools' not in json.loads(p.ai[-1]), offered(p) if 'tools' in p.ai[-1] else '')


def t_switches(app, p):
    section('A company can be switched off')
    reset(p)
    app.chat('hi', token=TOK1, conversation_id=None)
    check('both companies are offered', 'book_ride' in offered(p) and 'order_food' in offered(p), offered(p))
    for name in ('send_money', 'change_password', 'approve', 'set_role', 'pay'):
        check('there is no tool for: ' + name, not any(name in t for t in offered(p)))
    sql("REPLACE INTO Etelid_etelai_settings (name, value, updated_at) VALUES ('tools_off', 'book_ride', NOW())")
    p.reset()
    app.chat('hi', token=TOK1, conversation_id=None)
    check('one tool off', 'book_ride' not in offered(p) and 'get_ride_prices' in offered(p), offered(p))
    sql("DELETE FROM Etelid_etelai_settings WHERE name='tools_off'")
    off = App(p, env_extra={'ETELAI_PASS_KEY_RIDE': ''})
    try:
        reset(p)
        tok = off.sign_in(identity(1))
        p.script = [{'tool': 'book_ride', 'args': {'distance_km': 3, 'vehicle_type': 'bajaj'}}, 'x']
        off.chat('book', token=tok, pickup_lat=7.06, pickup_lng=38.47, conversation_id=None)
        check('no key for Ride: its tools are gone, Delivery stays', 'book_ride' not in offered(p) and 'order_food' in offered(p), offered(p))
        check('and nothing reaches it', p.calls == [], p.calls)
    finally:
        off.close()
