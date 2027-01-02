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
        'get_order_status' => array('delivery', 'order_status', 'see', 'The person\'s own latest order.', $none),
    );
}

function etelai_tool_on($name, $tool) {
    if (etelai_company_key($tool[0]) === '') return false;
    $off = array_map('trim', explode(',', (string) etelai_setting_get(etelai_db(), 'tools_off')));
    return !in_array($name, $off, true);
}

// The tools that are on, in the Gemini shape.
function etelai_agent_tools() {
    $out = array();
    foreach (etelai_tool_list() as $name => $t) {
        if (etelai_tool_on($name, $t)) $out[] = array('name' => $name, 'description' => $t[3],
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
    if (!$member || !isset($list[$name]) || !etelai_tool_on($name, $list[$name])) {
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
