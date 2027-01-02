<?php
// ETEL AI - the buttons on the cards. Signed-in members only, POST only, with the check value.
//   confirm {id}   do what the card says, once
//   dismiss {id}   "Not now"
//   choose  {id, vehicle}   from the price list to a booking card
//   cancel         a "cancel ride?" card       trip / share / now   for the screen
// ASCII only.
require_once __DIR__ . '/lib/core.php';
etelai_headers('POST, OPTIONS');
etelai_catch_all();

$action = isset($_GET['action']) && is_string($_GET['action']) ? $_GET['action'] : '';
unset($_SERVER['HTTP_X_ETEL_SERVICE_KEY']); // this address is never called by another Etel server
try { $___s = __DIR__ . '/../../EtelGroup/php/coming_soon.php'; if (is_file($___s)) { require_once $___s; etel_soon_guard_json($action, array()); } } catch (Exception $e) {} catch (Throwable $e) {}
require_once __DIR__ . '/lib/tools.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') etelai_fail('Unknown request.', 405);
$body = json_decode((string) file_get_contents('php://input', false, null, 0, 40000), true);
if (!is_array($body)) $body = array();
$action = isset($body['action']) && is_string($body['action']) ? $body['action'] : '';
$member = etelai_current_member(true);
if (!$member) etelai_fail('Please sign in.', 401);

function ok($d) { echo json_encode(array('ok' => true, 'data' => $d)); exit; }

// Asks a company, or stops with its words.
function ask($company, $tool, $member, $args) {
    $r = etelai_company($company, $tool, $member, $args);
    if (!$r['ok']) etelai_fail($r['error'], $r['unknown'] ? 502 : 409);
    return $r['data'];
}

if ($action === 'trip') ok(array('trip' => ask('ride', 'ride_status', $member, array())['ride']));
if ($action === 'share') ok(ask('ride', 'ride_share', $member, array()));
if ($action === 'now') {
    // The home screen. A company that cannot be reached is simply not shown.
    $out = array('trip' => null, 'order' => null);
    $r = etelai_company('ride', 'ride_status', $member, array());
    if ($r['ok']) $out['trip'] = $r['data']['ride'];
    $r = etelai_company('delivery', 'order_status', $member, array());
    if ($r['ok'] && $r['data']['order'] && $r['data']['order']['live']) $out['order'] = $r['data']['order'];
    ok($out);
}
if ($action === 'cancel') {
    $ride = ask('ride', 'ride_status', $member, array())['ride'];
    if (!$ride) etelai_fail('You have no active ride.', 409);
    ok(array('card' => etelai_card_make($member, 'cancel', array('ride_id' => $ride['id'], 'status' => $ride['status'],
        'destination' => $ride['destination'], 'fare' => $ride['fare']))));
}

$card = etelai_card_get($member, isset($body['id']) && is_string($body['id']) ? $body['id'] : '');
if (!$card) etelai_fail('This card was not found. Please ask again.', 404);
$d = $card['details'];

if ($action === 'choose') {
    $vehicle = isset($body['vehicle']) && is_string($body['vehicle']) ? $body['vehicle'] : '';
    if ($card['type'] !== 'ride_options' || !$card['fresh']) etelai_fail('This card is old. Please ask again.', 409);
    if (!in_array($vehicle, array_column($d['options'], 'vehicle_type'), true)) etelai_fail('Choose one of the vehicles on the card.', 400);
    $a = array_intersect_key($d, array_flip(array('pickup_lat', 'pickup_lng', 'dropoff_lat', 'dropoff_lng', 'distance_km')));
    if ($d['dropoff_lat']) $a['destination_name'] = $d['destination'];
    $a['vehicle_type'] = $vehicle;
    ok(array('card' => etelai_card_make($member, 'ride', ask('ride', 'ride_price', $member, $a))));
}

if ($action === 'dismiss') {
    if ($card['state'] === 'open') etelai_card_state($card['id'], 'gone');
    ok(array('state' => 'gone'));
}

if ($action !== 'confirm') etelai_fail('Unknown request.', 400);
$acts = etelai_card_actions();
if (!isset($acts[$card['type']])) etelai_fail('There is nothing to confirm on this card.', 409);
// A help message: the text the person sees (and may have changed) is what is sent. Check it before the card is used up.
if ($card['type'] === 'help') {
    foreach (array('subject' => 160, 'body' => 4000) as $k => $max) {
        if (isset($body[$k]) && is_string($body[$k])) $d[$k] = trim(mb_substr($body[$k], 0, $max, 'UTF-8'));
    }
    if (mb_strlen($d['subject'], 'UTF-8') < 3) etelai_fail('Please write a short title (at least 3 letters).', 400);
    if (mb_strlen($d['body'], 'UTF-8') < 5) etelai_fail('Please tell us what happened (at least 5 letters).', 400);
}
if (!etelai_card_claim($member, $card['id'])) {
    $card = etelai_card_get($member, $card['id']);
    if ($card['state'] === 'done') ok(array('state' => 'done') + (array) json_decode((string) $card['result'], true));
    if ($card['state'] === 'running') ok(array('state' => 'running'));
    if ($card['state'] === 'unknown') ok(array('state' => 'unknown'));
    etelai_fail('This card is old. Please ask again.', 409);
}
list($company, $tool) = $acts[$card['type']];
if (!etelai_company_key($company)) { etelai_card_state($card['id'], 'gone'); etelai_fail('This service is switched off.', 409); }

if ($card['type'] === 'ride') {
    $a = array_intersect_key($d, array_flip(array('pickup_lat', 'pickup_lng', 'dropoff_lat', 'dropoff_lng', 'distance_km', 'vehicle_type', 'fare', 'quote_token')));
    if ($d['dropoff_lat']) $a['destination_name'] = $d['destination'];
} elseif ($card['type'] === 'cancel') {
    $a = array('ride_id' => $d['ride_id'], 'status' => $d['status']);
} elseif ($card['type'] === 'help') {
    $a = array_intersect_key($d, array_flip(array('about', 'category', 'subject', 'body')));
    $a['lang'] = (isset($body['lang']) && $body['lang'] === 'en') ? 'en' : 'am';
} else {
    $a = array('items' => array_map(function ($i) { return array('item_id' => $i['item_id'], 'quantity' => $i['quantity']); }, $d['items']),
        'lat' => $d['lat'], 'lng' => $d['lng'], 'total' => $d['total']);
}

$r = etelai_company($company, $tool, $member, $a);
if (!$r['ok']) {
    // A clear "no" closes the card (a help message stays, so the words are not lost). No clear answer: never try again by itself.
    etelai_card_state($card['id'], $r['unknown'] ? 'unknown' : ($card['type'] === 'help' ? 'open' : 'gone'));
    if ($r['unknown']) ok(array('state' => 'unknown', 'message' => $r['error']));
    etelai_fail($r['error'], 409);
}
$x = $r['data'];

if (!empty($x['price_changed']) || !empty($x['changed'])) {
    etelai_card_state($card['id'], 'gone');
    if ($card['type'] === 'ride') $new = array_merge($d, array('fare' => $x['fare'], 'quote_token' => $x['quote_token'], 'hold_seconds' => $x['hold_seconds']));
    elseif ($card['type'] === 'order') $new = array_merge($d, array_diff_key($x, array('price_changed' => 1)));
    else $new = array_merge($d, array('ride_id' => $x['ride_id'], 'status' => $x['status']));
    ok(array('changed' => true, 'card' => etelai_card_make($member, $card['type'], $new)));
}

if ($card['type'] === 'help') {
    $result = array('ref' => $x['ref']);
} elseif ($card['type'] === 'order') {
    $result = array('order' => array('code' => $x['order_code'], 'total' => $x['total'], 'status' => 'pending'));
} elseif ($card['type'] === 'cancel') {
    $result = array('cancelled' => true, 'message' => isset($x['message']) ? $x['message'] : '');
} else {
    $s = etelai_company('ride', 'ride_status', $member, array());
    $result = array('trip' => $s['ok'] ? $s['data']['ride'] : null);
}
etelai_card_state($card['id'], 'done', $card['type'] === 'ride' ? array() : $result);
ok(array('state' => 'done') + $result);
