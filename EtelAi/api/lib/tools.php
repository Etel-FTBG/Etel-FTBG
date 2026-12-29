<?php
// ETEL AI - the tools the AI may use, and the call to Etel Delivery. ASCII only.
// Booking, ordering and cancelling are OFF. They come back with the Confirm button (step A2).
require_once __DIR__ . '/privacy.php';

// name => array(Delivery action, description, parameters)
function etelai_tool_list() {
    $items = array('type' => 'array', 'items' => array('type' => 'object', 'properties' => array(
        'item_id' => array('type' => 'integer'), 'quantity' => array('type' => 'integer'))));
    $named = array('type' => 'array', 'items' => array('type' => 'object', 'properties' => array(
        'name' => array('type' => 'string'), 'quantity' => array('type' => 'integer'))));
    $zone = array('type' => 'string', 'description' => 'Only if the person names a zone. Otherwise leave it out.');
    $none = new stdClass();
    return array(
        'get_ride_quote' => array('agent_ride_quote', 'Estimated ETEL Ride fare in ETB. Give a destination place name or a distance in km. Pickup is the device location.', array(
            'vehicle_type' => array('type' => 'string', 'enum' => array('bajaj', 'moto', 'car', 'minibus')),
            'destination_name' => array('type' => 'string'), 'distance_km' => array('type' => 'number'))),
        'search_items' => array('agent_search_items', 'Search the Etel Delivery market for something to buy.', array('query' => array('type' => 'string'))),
        'find_and_quote' => array('agent_find_and_quote', 'Find named items and give the price with delivery. It does not order.', array('items' => $named, 'to_zone' => $zone)),
        'get_order_quote' => array('agent_order_quote', 'Price with delivery for item ids. It does not order.', array('items' => $items, 'to_zone' => $zone)),
        'get_ride_status' => array('agent_ride_status', 'Status of the person\'s own active ride.', $none),
        'get_order_status' => array('agent_order_status', 'Status of the person\'s own latest order.', $none),
    );
}

// The same list in the Gemini shape.
function etelai_agent_tools() {
    $out = array();
    foreach (etelai_tool_list() as $name => $t) {
        $out[] = array('name' => $name, 'description' => $t[1],
            'parameters' => array('type' => 'object', 'properties' => $t[2]));
    }
    return array(array('functionDeclarations' => $out));
}

function etelai_tools_to_openai_format($geminiTools) {
    if (!$geminiTools) { return null; }
    $out = array();
    foreach ($geminiTools[0]['functionDeclarations'] as $fn) {
        $out[] = array('type' => 'function', 'function' => $fn);
    }
    return $out;
}

// Runs one tool. A name that is not in the list does nothing.
// $extra: the person's session key and device position. The AI never sees them.
function etelai_run_tool($name, $args, $extra, $member) {
    $list = etelai_tool_list();
    if (!isset($list[$name])) {
        return array('error' => 'This is not possible in the chat. Ask the person to use the Etel Ride or Etel Delivery app.');
    }
    $token = isset($extra['etel_sso_token']) ? $extra['etel_sso_token'] : '';
    return etelai_clean_tool_result(etelai_call_delivery($list[$name][0], $args, $extra), $member, $token);
}

function etelai_call_delivery($action, $args, $extra) {
    if (!defined('DELIVERY_SERVICE_KEY') || DELIVERY_SERVICE_KEY === '') {
        return array('error' => 'This service is not set up yet.');
    }
    $ch = curl_init(DELIVERY_API_BASE . '?action=' . rawurlencode($action));
    curl_setopt_array($ch, array(
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => json_encode(array_merge((array) $args, $extra)),
        CURLOPT_HTTPHEADER     => array('Content-Type: application/json', 'X-Etel-Service-Key: ' . DELIVERY_SERVICE_KEY),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 10,
        CURLOPT_CONNECTTIMEOUT => 5,
    ));
    $resp = curl_exec($ch);
    $curlErr = curl_error($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($resp === false) {
        error_log('[ETEL AI] delivery call failed (' . $action . '): ' . $curlErr);
        return array('error' => 'Could not reach the Delivery service right now.');
    }
    $d = json_decode($resp, true);
    if (!is_array($d)) {
        error_log('[ETEL AI] delivery call (' . $action . ') gave no JSON, HTTP ' . $code);
        return array('error' => 'The Delivery service gave an unexpected answer.');
    }
    if (empty($d['success']) && empty($d['ok'])) {
        return array('error' => isset($d['message']) ? $d['message'] : (isset($d['error']) ? $d['error'] : 'Request failed.'));
    }
    return isset($d['data']) ? $d['data'] : $d;
}
