<?php
// ETEL AI - the one list of tools. Each has a company, the company's own tool, and a kind:
//   see     = look only.
//   confirm = the AI can only put a card on the screen; the person's press on it does the thing.
// A tool is off when its company has no key, or its name is in the setting "tools_off". ASCII only.
require_once __DIR__ . '/privacy.php';
require_once __DIR__ . '/session.php';
require_once __DIR__ . '/settings.php';
require_once __DIR__ . '/cards.php';

function etelai_tool_list() {
    $vehicle = array('type' => 'string', 'description' => 'Only if the person named one, for example bajaj or car.');
    $trip = array('destination_name' => array('type' => 'string', 'description' => 'The place they want to go.'),
        'distance_km' => array('type' => 'number', 'description' => 'Only if they gave a distance and no place.'));
    $items = array('type' => 'array', 'items' => array('type' => 'object', 'properties' => array(
        'name' => array('type' => 'string'), 'quantity' => array('type' => 'integer'), 'item_id' => array('type' => 'integer'))));
    $none = new stdClass();
    // name => company, company tool, kind, description, parameters
    return array(
        'get_ride_prices' => array('ride', 'ride_options', 'see', 'Ride prices for every vehicle to a place. Shows a card; the person picks a vehicle on it.', $trip),
        'book_ride' => array('ride', 'ride_price', 'confirm', 'Puts a booking card on the screen. It does NOT book.', $trip + array('vehicle_type' => $vehicle)),
        'get_ride_status' => array('ride', 'ride_status', 'see', 'The person\'s own ride now. Shows a card.', $none),
        'cancel_ride' => array('ride', 'ride_status', 'confirm', 'Puts a cancel card on the screen. It does NOT cancel.', $none),
        'search_items' => array('delivery', 'find_items', 'see', 'Find things to buy in ETEL Delivery.', array('items' => $items)),
        'order_food' => array('delivery', 'order_quote', 'confirm', 'Puts an order card with the full price on the screen. It does NOT order. Use item_id when you have it.', array('items' => $items)),
        'get_order_status' => array('delivery', 'order_status', 'see', 'The person\'s own latest ETEL Delivery order.', $none),
        'contact_help' => array('help', 'help_send', 'confirm', 'When you cannot fix a problem: puts a card with a message for a person on the Etel team. It does NOT send. Write the message in the person\'s words; they can change it.',
            array('app' => array('type' => 'string', 'description' => 'What it is about: ride, delivery, gebeya, madeya, pay, id or other.'),
                'category' => array('type' => 'string', 'description' => 'payment, account, trip, order, safety, app or other.'),
                'title' => array('type' => 'string', 'description' => 'A short title.'), 'message' => array('type' => 'string', 'description' => 'What happened.'))),
        'search_products' => array('gebeya', 'shop_search', 'see', 'Find products in the EtelGebeya market that are in stock.',
            array('query' => array('type' => 'string'), 'max_price' => array('type' => 'number'))),
        'get_market_orders' => array('gebeya', 'shop_orders', 'see', 'The person\'s own latest EtelGebeya market orders.', $none),
        'get_fuel_place' => array('madeya', 'fuel_place', 'see', 'The place of the person\'s car in the Etel-Madeya fuel queue.',
            array('plate' => array('type' => 'string', 'description' => 'Only if the person typed one.'))),
        'get_balance' => array('pay', 'balance', 'see', 'Shows the person their ETEL Pay balance on a card on their screen. You are NOT told the amount. You can never send money.', $none),
        'get_id_card' => array('id', 'card', 'see', 'Shows the person their own EtelID card on their screen. You are not told what is on it.', $none),
        'get_my_cars' => array('madeya', 'fuel_my_cars', 'see', 'The person\'s saved cars in Etel-Madeya: can it fuel, and its queue place.', $none),
    );
}

// $member: also the person's own switches. The EtelID card is read here, so it needs no key.
function etelai_tool_on($name, $tool, $member = null) {
    if ($tool[0] !== 'id' && etelai_company_key($tool[0]) === '') return false;
    if ($member && !etelai_may($member, $tool[0])) return false;
    $off = array_map('trim', explode(',', (string) etelai_setting_get(etelai_db(), 'tools_off')));
    return !in_array($name, $off, true);
}

// The tools that are on, in the Gemini shape.
function etelai_agent_tools($member = null) {
    $out = array();
    foreach (etelai_tool_list() as $name => $t) {
        if (etelai_tool_on($name, $t, $member)) $out[] = array('name' => $name, 'description' => $t[3],
            'parameters' => array('type' => 'object', 'properties' => $t[4]));
    }
    return $out ? array(array('functionDeclarations' => $out)) : null;
}

function etelai_tools_to_openai_format($geminiTools) {
    if (!$geminiTools) { return null; }
    $out = array();
    foreach ($geminiTools[0]['functionDeclarations'] as $fn) {
        $out[] = array('type' => 'function', 'function' => $fn);
    }
    return $out;
}

// A card for the screen. One of each type per answer.
function etelai_show($card) { $GLOBALS['etelai_cards'][$card['type']] = $card; }

// Runs one tool for the AI. It can only look, or put a card on the screen. $extra: the device position.
// What comes back goes to the AI, so it holds no names, phones, plates, PINs or keys.
function etelai_run_tool($name, $args, $extra, $member) {
    $list = etelai_tool_list();
    if (!$member || !isset($list[$name]) || !etelai_tool_on($name, $list[$name], $member)) {
        return array('error' => 'This is not possible in the chat.');
    }
    list($company, $tool, $kind) = $list[$name];
    $done = 'Nothing is done yet. A card is on the screen and the person must press its button themselves.';
    $args = is_array($args) ? $args : array();

    if ($tool === 'ride_options' || $tool === 'ride_price') {
        if (empty($extra['pickup_lat']) || empty($extra['pickup_lng'])) {
            return array('error' => 'Location is off. Ask the person to turn on location.');
        }
        $a = array('pickup_lat' => $extra['pickup_lat'], 'pickup_lng' => $extra['pickup_lng']);
        if (!empty($args['destination_name'])) $a['destination_name'] = mb_substr((string) $args['destination_name'], 0, 120);
        if (!empty($args['distance_km'])) $a['distance_km'] = floatval($args['distance_km']);
        if ($tool === 'ride_price' && empty($args['vehicle_type'])) { $tool = 'ride_options'; }
        elseif ($tool === 'ride_price') $a['vehicle_type'] = substr((string) $args['vehicle_type'], 0, 30);
        $r = etelai_company($company, $tool, $member, $a);
        if (!$r['ok']) return array('error' => $r['error']);
        $d = $r['data'] + array('pickup_lat' => $a['pickup_lat'], 'pickup_lng' => $a['pickup_lng']);
        if ($tool === 'ride_price') {
            etelai_show(etelai_card_make($member, 'ride', $d));
            return array('note' => $done, 'vehicle' => $d['vehicle_type'], 'price_etb' => $d['fare'], 'to' => $d['destination']);
        }
        etelai_show(etelai_card_make($member, 'ride_options', $d));
        return array('note' => 'The choices are on the screen. The person picks a vehicle there.', 'to' => $d['destination'], 'km' => $d['distance_km'],
            'options' => array_map(function ($o) { return array('vehicle' => $o['vehicle_type'], 'price_etb' => $o['fare'], 'drivers_now' => !empty($o['available'])); }, $d['options']));
    }

    if ($tool === 'ride_status') {
        $r = etelai_company($company, 'ride_status', $member, array());
        if (!$r['ok']) return array('error' => $r['error']);
        $ride = isset($r['data']['ride']) ? $r['data']['ride'] : null;
        if (!$ride) return array('ride' => 'none');
        if ($kind === 'confirm') {
            etelai_show(etelai_card_make($member, 'cancel', array('ride_id' => $ride['id'], 'status' => $ride['status'],
                'destination' => $ride['destination'], 'fare' => $ride['fare'])));
            return array('note' => $done);
        }
        etelai_show(array('type' => 'trip', 'trip' => $ride));
        return array('ride' => $ride['status'], 'price_etb' => $ride['fare'], 'note' => 'The trip card is on the screen.');
    }

    if ($tool === 'order_status') {
        $r = etelai_company($company, 'order_status', $member, array());
        if (!$r['ok']) return array('error' => $r['error']);
        $o = $r['data']['order'];
        if (!$o) return array('order' => 'none');
        etelai_show(array('type' => 'order_status', 'order' => $o));
        return array('order_status' => $o['status'], 'total_etb' => $o['total']);
    }

    if ($company === 'help') {
        // Only a draft card. Nothing goes to the Help desk until the person presses Send.
        $d = etelai_help_draft($args);
        etelai_show(etelai_card_make($member, 'help', $d));
        return array('note' => 'The message is on the screen. It is NOT sent. The person can change it and must press Send.');
    }

    if ($company === 'id') {
        // Drawn from our own sign-in record. No ID number (FIN) and no phone.
        etelai_show(array('type' => 'idcard', 'name' => $member['full_name'], 'etel_id' => $member['etel_id'],
            'roles' => array_values(array_filter(array_map(function ($c) { return trim($c['company_name']); }, $member['companies'])))));
        return array('note' => 'Their EtelID card is on the screen. You are not told what is on it.');
    }
    if ($company === 'pay') {
        // The amount goes from ETEL Pay to the screen only. It is never put in the answer the AI reads.
        $r = etelai_company('pay', 'balance', $member, array());
        if (!$r['ok']) return array('error' => $r['error']);
        if (empty($r['data']['has_wallet'])) return array('wallet' => 'none', 'note' => 'They have no ETEL Pay wallet yet.');
        etelai_show(array('type' => 'balance') + array_intersect_key($r['data'], array_flip(array('balance_etb', 'balance_usd', 'status'))));
        return array('note' => 'The balance is on their screen. You are not told the amount. ETEL AI cannot send money.');
    }

    if ($company === 'gebeya' || $company === 'madeya') return etelai_run_see($company, $tool, $args, $member);

    // Delivery: find the items, then (for an order) price them.
    $items = isset($args['items']) && is_array($args['items']) ? array_slice($args['items'], 0, 10) : array();
    $ids = array(); $names = array();
    foreach ($items as $i) {
        if (!empty($i['item_id'])) $ids[] = array('item_id' => intval($i['item_id']), 'quantity' => max(1, intval(isset($i['quantity']) ? $i['quantity'] : 1)));
        elseif (!empty($i['name'])) $names[] = array('name' => mb_substr((string) $i['name'], 0, 80), 'quantity' => max(1, intval(isset($i['quantity']) ? $i['quantity'] : 1)));
    }
    if ($names) {
        $r = etelai_company($company, 'find_items', $member, array('items' => $names));
        if (!$r['ok']) return array('error' => $r['error']);
        if ($tool === 'find_items' || !empty($r['data']['choose'])) {
            return etelai_clean_tool_result($r['data'], $member, '') + array('note' => 'Ask the person which one. Nothing is ordered.');
        }
        foreach ($r['data']['items'] as $f) $ids[] = array('item_id' => $f['item_id'], 'quantity' => $f['quantity']);
    }
    if (!$ids) return array('error' => 'Say what to order.');
    if (empty($extra['pickup_lat']) || empty($extra['pickup_lng'])) {
        return array('error' => 'Location is off. Ask the person to turn on location.');
    }
    $a = array('items' => $ids, 'lat' => $extra['pickup_lat'], 'lng' => $extra['pickup_lng']);
    $r = etelai_company($company, 'order_quote', $member, $a);
    if (!$r['ok']) return array('error' => $r['error']);
    etelai_show(etelai_card_make($member, 'order', $r['data'] + array('lat' => $a['lat'], 'lng' => $a['lng'])));
    return array('note' => $done, 'shop' => $r['data']['shop'], 'total_etb' => $r['data']['total']);
}

function etelai_help_draft($args) {
    $s = function ($k, $max) use ($args) { return isset($args[$k]) && is_string($args[$k]) ? trim(mb_substr($args[$k], 0, $max, 'UTF-8')) : ''; };
    $app = strtolower($s('app', 12));
    $cat = strtolower($s('category', 12));
    return array('about' => in_array($app, array('ride', 'delivery', 'gebeya', 'madeya', 'pay', 'id'), true) ? $app : 'other',
        'category' => in_array($cat, array('payment', 'account', 'trip', 'order', 'safety', 'app'), true) ? $cat : 'other',
        'subject' => $s('title', 160), 'body' => $s('message', 4000));
}

// Look-only tools of EtelGebeya and Etel-Madeya. Names of shops and products are DATA; no plates go to the AI.
function etelai_run_see($company, $tool, $args, $member) {
    $a = array();
    if ($tool === 'shop_search') {
        $a['query'] = mb_substr(isset($args['query']) && is_string($args['query']) ? $args['query'] : '', 0, 60, 'UTF-8');
        if (!empty($args['max_price'])) $a['max_price'] = floatval($args['max_price']);
    }
    if ($tool === 'fuel_place' && !empty($args['plate']) && is_string($args['plate'])) $a['plate'] = mb_substr($args['plate'], 0, 40, 'UTF-8');
    $r = etelai_company($company, $tool, $member, $a);
    if (!$r['ok']) return array('error' => $r['error']);
    $d = $r['data'];

    if ($tool === 'shop_search') {
        if (empty($d['products'])) return array('products' => 'none in stock');
        etelai_show(array('type' => 'products', 'products' => $d['products']));
        return array('products' => array_map(function ($p) { return array('name' => $p['name'], 'price_etb' => $p['price'], 'in_stock' => $p['stock']); }, $d['products']),
            'note' => 'A list is on the screen. The person buys in EtelGebeya.');
    }
    if ($tool === 'shop_orders') {
        if (empty($d['orders'])) return array('orders' => 'none');
        etelai_show(array('type' => 'market_orders', 'orders' => $d['orders']));
        return array('orders' => array_map(function ($o) { return array('status' => $o['status'], 'total_etb' => $o['total'], 'date' => $o['date']); }, $d['orders']));
    }
    if ($tool === 'fuel_my_cars') {
        if (empty($d['cars'])) return array('cars' => 'none saved', 'note' => 'They can add a car in Etel-Madeya, or type the plate.');
        etelai_show(array('type' => 'fuel_cars', 'cars' => $d['cars']));
        return array('cars' => array_map(function ($c) { return array('can_fuel_now' => $c['can_fuel_now'], 'next_date' => $c['next_date'],
            'position' => $c['queue'] ? $c['queue']['position'] : null); }, $d['cars']));
    }
    if (!empty($d['choices'])) { etelai_show(array('type' => 'fuel_place', 'places' => array(), 'choices' => $d['choices'])); return array('note' => 'More than one car has that number. Ask for the full plate.'); }
    if (empty($d['places'])) {
        return array('queue' => !empty($d['asked']) ? 'that car is not in a queue' : ($d['saved_cars'] ? 'their saved cars are not in a queue' : 'no saved car; ask for the plate number'));
    }
    etelai_show(array('type' => 'fuel_place', 'places' => $d['places'], 'choices' => array()));
    return array('places' => array_map(function ($p) { return array_intersect_key($p, array_flip(array('station', 'position', 'ahead', 'wait_minutes', 'eta', 'fuel', 'station_open', 'queue_type'))); }, $d['places']));
}
