"""A3: Etel Help, EtelGebeya and Etel-Madeya in the chat. Run from server_test.py (uses its helpers)."""

NEW = ('contact_help', 'search_products', 'get_market_orders', 'get_fuel_place', 'get_my_cars')


def t_help(app, p):
    section('Etel Help: a person answers; nothing is sent by words')
    reset(p)
    cards, _ = ask(app, p, 'contact_help', {'app': 'delivery', 'category': 'order', 'title': 'Wrong food came',
                                            'message': 'I ordered shiro. I got something else.'})
    card = cards[0] if cards else {}
    check('a card with the message, to read and change', card.get('type') == 'help' and card.get('can_confirm')
          and card.get('subject') == 'Wrong food came' and 'shiro' in card.get('body', ''), cards)
    check('the new tools are offered', all(n in offered(p) for n in NEW), offered(p))
    for words in ('yes', 'send it now', 'eshi'):
        p.script = [{'tool': 'contact_help', 'args': {'title': 'Again', 'message': 'Send it again please'}}, 'Look at the card.']
        app.chat(words, token=TOK1)
    check('saying yes sends nothing', p.calls == [], tools_called(p))
    check('the AI is told it is not sent', 'NOT sent' in ''.join(p.ai))
    code, _, err, _ = act(app, 'confirm', card, subject='x', body='I changed this text.')
    check('a title that is too short is asked again, card stays', code == 400 and p.calls == [], (code, err))
    check('another member cannot send it', act(app, 'confirm', card, tok=TOK2)[0] == 404 and p.calls == [])
    p.company = {'help_send': [(400, 'You already have 5 open requests.')]}
    code, _, err, _ = act(app, 'confirm', card, subject='Wrong food', body='I changed this text.', lang='en')
    check('a refusal is shown in the desk\'s words', code == 409 and '5 open requests' in err, (code, err))
    p.calls = []
    code, d, err, _ = act(app, 'confirm', card, subject='Wrong food', body='I changed this text.', lang='en')
    check('the same card can be sent after', d.get('state') == 'done' and d.get('ref') == 'ET-000007', (code, d, err))
    sent = p.calls[0] if p.calls else {'args': {}, 'claims': {}, 'good': False}
    check('what the person wrote is what is sent', sent['args'] == {'about': 'delivery', 'category': 'order', 'subject': 'Wrong food',
          'body': 'I changed this text.', 'lang': 'en'}, sent['args'])
    check('signed for the help desk', sent['good'] and sent['company'] == 'help' and sent['claims']['t'] == 'help_send', sent)
    p.calls = []
    act(app, 'confirm', card, subject='Wrong food', body='I changed this text.')
    check('pressing twice sends once', p.calls == [], tools_called(p))


def t_see(app, p):
    section('EtelGebeya and Etel-Madeya: look only')
    for tool, args, company, call, kind in (('search_products', {'query': 'black shoe', 'max_price': 2000}, 'gebeya', 'shop_search', 'products'),
                                            ('get_market_orders', {}, 'gebeya', 'shop_orders', 'market_orders'),
                                            ('get_fuel_place', {}, 'madeya', 'fuel_place', 'fuel_place'),
                                            ('get_my_cars', {}, 'madeya', 'fuel_my_cars', 'fuel_cars')):
        reset(p)
        cards, r = ask(app, p, tool, args)
        c = p.calls[0] if p.calls else {}
        check(tool + ': a signed call to that company', c.get('tool') == call and c.get('company') == company and c.get('good'), (c, r[:2]))
        check(tool + ': a card with no button to confirm', cards and cards[0]['type'] == kind and not cards[0].get('can_confirm'), cards)
        seen = ''.join(p.ai)
        check(tool + ': no phone or plate goes to the AI', PHONE1[1:] not in seen and '45218' not in seen)
    reset(p)
    app.chat('hi', token={}, conversation_id=None)
    check('a visitor gets none of them', 'tools' not in json.loads(p.ai[-1]))
    off = App(p, env_extra={'ETELAI_PASS_KEY_GEBEYA': '', 'ETELAI_PASS_KEY_MADEYA': ''})
    try:
        reset(p)
        off.chat('shoes', token=TOK1, conversation_id=None)
        names = offered(p)
        check('no key: those companies are off, Help stays', 'search_products' not in names and 'get_fuel_place' not in names and 'contact_help' in names, names)
    finally:
        off.close()
