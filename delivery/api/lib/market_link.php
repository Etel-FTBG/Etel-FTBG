<?php
// Market -> Delivery link, step 2: a read-only price quote for Etel Market.
//
// The Market asks "what would a parcel from the shop to the buyer cost?" and charges the buyer that price, so a courier
// is paid like on any Delivery parcel (courier pay = delivery fee). Nothing here creates an order or moves money.
// Pure helpers (no database) so they can be tested without one; the controller does the quote itself.

require_once __DIR__ . '/package_orders.php';

// The server switch value (MARKET_LINK_ENABLED). Off unless it clearly says on.
function etel_market_link_is_on($v) {
    return in_array(strtolower(trim((string) $v)), array('1', 'true', 'on', 'yes'), true);
}

// Checks the shared service key (X-Etel-Service-Key, same ETELID_SERVICE_KEY the other apps use). Stops the request when wrong.
function etel_market_link_require_key() {
    $configured = etel_env('ETELID_SERVICE_KEY', 'CFG_ETELID_SERVICE_KEY', '');
    if (!$configured) fail('Service key not configured on Delivery.', 500);
    $provided = '';
    if (isset($_SERVER['HTTP_X_ETEL_SERVICE_KEY'])) {
        $provided = $_SERVER['HTTP_X_ETEL_SERVICE_KEY'];
    } elseif (function_exists('getallheaders')) {
        foreach (getallheaders() as $hk => $hv) {
            if (strcasecmp($hk, 'X-Etel-Service-Key') === 0) { $provided = $hv; break; }
        }
    }
    if (!hash_equals((string) $configured, (string) $provided)) fail('Invalid or missing service key.', 401);
}

// One place the Market sent: needs a real map pin inside Ethiopia. Returns array(lat, lng, address) or null.
function etel_market_link_place($in, $fallback_label) {
    if (!is_array($in)) return null;
    if (!isset($in['lat'], $in['lng']) || !is_numeric($in['lat']) || !is_numeric($in['lng'])) return null;
    $lat = floatval($in['lat']); $lng = floatval($in['lng']);
    if ($lat <= 3 || $lat >= 15 || $lng <= 33 || $lng >= 48) return null;
    $addr = isset($in['address']) ? preg_replace('/[\x00-\x1F\x7F]/', ' ', (string) $in['address']) : '';
    $addr = trim(substr($addr, 0, 255));
    if ($addr === '') $addr = $fallback_label;
    return array('lat' => $lat, 'lng' => $lng, 'address' => $addr);
}

// What the Market sent -> array('pickup' => .., 'drop' => .., 'details' => array(weight_kg, size)) for etel_package_quote, or an error string.
// Both places need a map pin (no guessing from an area name). Weight defaults to 1 kg and is kept in range; an unknown size is "small".
function etel_market_link_input($in) {
    if (!is_array($in)) return 'Send the shop pickup point and the buyer address as map pins.';
    $pickup = etel_market_link_place(isset($in['pickup']) ? $in['pickup'] : null, 'Market shop pickup');
    if (!$pickup) return 'The shop has no map pin yet (a pickup point is needed).';
    $drop = etel_market_link_place(isset($in['drop']) ? $in['drop'] : null, 'Market buyer address');
    if (!$drop) return 'The buyer address needs a map pin.';
    $w = (isset($in['weight_kg']) && is_numeric($in['weight_kg'])) ? floatval($in['weight_kg']) : 1.0;
    $w = round(min(1000, max(0.1, $w)), 2);
    $size = isset($in['size']) ? strtolower(trim((string) $in['size'])) : 'small';
    $sizes = etel_package_sizes();
    if (!isset($sizes[$size])) $size = 'small';
    return array('pickup' => $pickup, 'drop' => $drop, 'details' => array('weight_kg' => $w, 'size' => $size));
}

// The vehicle to price: a motorbike when it can carry the parcel, else the cheapest that can. null when none can (never a made-up price).
function etel_market_link_pick($quote, $prefer = 'moto') {
    if (!is_array($quote) || empty($quote['ok']) || empty($quote['options'])) return null;
    $best = null;
    foreach ($quote['options'] as $o) {
        if ($o['vehicle_class'] === $prefer) { $best = $o; break; }
        if ($best === null || $o['price'] < $best['price']) $best = $o;
    }
    return array('vehicle_class' => $best['vehicle_class'], 'label' => $best['label'], 'fee' => intval($best['price']));
}

// The answer for the Market: the chosen fee plus every option. No PIN, token or phone.
function etel_market_link_answer($quote, $pick) {
    $opts = array();
    foreach ($quote['options'] as $o) $opts[] = array('vehicle_class' => $o['vehicle_class'], 'label' => $o['label'], 'fee' => intval($o['price']));
    return array('currency' => 'ETB', 'fee' => $pick['fee'], 'vehicle_class' => $pick['vehicle_class'], 'label' => $pick['label'],
        'distance_km' => $quote['distance_km'], 'eta_min' => $quote['eta_min'], 'options' => $opts);
}
