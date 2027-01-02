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

// ---- Step 4: make the job for a Market order that is already paid ----

// What the Market sends to create a job -> array(ref, expected_fee, base (for etel_market_link_input), recipient_name, recipient_phone, sender_name, sender_phone, description, notes) or an error string.
// market_ref is the Market's own order code (letters, digits, - and _ only); the same ref never makes a second job.
function etel_market_link_job_input($in) {
    if (!is_array($in)) return 'Send the order details.';
    $ref = isset($in['market_ref']) ? trim((string) $in['market_ref']) : '';
    if (!preg_match('/^[A-Za-z0-9_-]{3,40}$/', $ref)) return 'market_ref must be 3 to 40 letters, digits, - or _.';
    $fee = (isset($in['expected_fee']) && is_numeric($in['expected_fee'])) ? intval(round(floatval($in['expected_fee']))) : 0;
    if ($fee <= 0 || $fee > 5000) return 'expected_fee must be the Delivery price the buyer was charged.';
    $base = etel_market_link_input($in);
    if (is_string($base)) return $base;
    $rname = isset($in['recipient_name']) ? trim(preg_replace('/[\x00-\x1F\x7F]/', ' ', (string) $in['recipient_name'])) : '';
    if ($rname === '' || strlen($rname) > 120) return 'recipient_name is needed.';
    $desc = isset($in['description']) ? trim(preg_replace('/[\x00-\x1F\x7F]/', ' ', (string) $in['description'])) : '';
    if ($desc === '') $desc = 'Market order ' . $ref;
    return array('ref' => $ref, 'expected_fee' => $fee, 'base' => $base, 'recipient_name' => $rname,
        'recipient_phone' => isset($in['recipient_phone']) ? (string) $in['recipient_phone'] : '',
        'sender_name' => isset($in['sender_name']) ? trim((string) $in['sender_name']) : '',
        'sender_phone' => isset($in['sender_phone']) ? (string) $in['sender_phone'] : '',
        'description' => substr($desc, 0, 255),
        'notes' => isset($in['notes']) ? substr(trim(preg_replace('/[\x00-\x1F\x7F]/', ' ', (string) $in['notes'])), 0, 400) : '');
}

// Adds orders.market_ref (the Market order code, one job per code). Safe to call many times.
function etel_market_link_ensure_schema($pdo) {
    static $done = false;
    if ($done) return;
    $done = true;
    try {
        $have = false;
        foreach ($pdo->query('SHOW COLUMNS FROM orders')->fetchAll() as $c) { if ($c['Field'] === 'market_ref') $have = true; }
        if (!$have) $pdo->exec('ALTER TABLE orders ADD COLUMN market_ref VARCHAR(40) NULL DEFAULT NULL, ADD UNIQUE KEY uq_orders_market_ref (market_ref)');
    } catch (Exception $e) { error_log('[ETEL] market link schema: ' . $e->getMessage()); }
}

// Pure. Is this job (a row with 'status') a cancelled one? A cancelled job never blocks a new request for the same Market order.
function etel_market_link_is_cancelled($row) {
    return is_array($row) && isset($row['status']) && $row['status'] === 'cancelled';
}

// The job already made for this Market order, or null.
function etel_market_link_find($pdo, $ref) {
    etel_market_link_ensure_schema($pdo);
    $q = $pdo->prepare("SELECT id, order_code, status, delivery_fee, pickup_pin, delivery_pin FROM orders WHERE market_ref = ? LIMIT 1");
    $q->execute(array($ref));
    $r = $q->fetch();
    return $r ? $r : null;
}

// Makes the job. The buyer already paid the Market, so the job is marked paid (the courier collects no cash) and tagged with market_ref
// so a list can show what the Market owes Delivery. Refuses when Delivery's price today differs from what the buyer was charged.
// Returns array('ok' => true, order_id, order_code, status, delivery_fee, repeat) or array('ok' => false, 'message', 'code').
function etel_market_link_create($pdo, $bridge_user, $job) {
    $have = etel_market_link_find($pdo, $job['ref']);
    if ($have && etel_market_link_is_cancelled($have)) {   // the seller asks again after a cancelled job: free the code so a fresh job can take it
        $pdo->prepare("UPDATE orders SET market_ref = NULL WHERE id = ? AND status = 'cancelled'")->execute(array(intval($have['id'])));
        $have = null;
    }
    if ($have) return array('ok' => true, 'repeat' => true, 'order_id' => intval($have['id']), 'order_code' => $have['order_code'], 'status' => $have['status'], 'delivery_fee' => intval($have['delivery_fee']),
        'pickup_pin' => (string) $have['pickup_pin'], 'delivery_pin' => (string) $have['delivery_pin']);
    $q = etel_package_quote($pdo, $job['base']['pickup'], $job['base']['drop'], $job['base']['details']);
    if (empty($q['ok'])) return array('ok' => false, 'code' => 422, 'message' => isset($q['message']) ? $q['message'] : 'No price for this trip.');
    $pick = etel_market_link_pick($q);
    if (!$pick) return array('ok' => false, 'code' => 422, 'message' => 'No vehicle can carry this parcel.');
    if (intval($pick['fee']) !== intval($job['expected_fee'])) {
        return array('ok' => false, 'code' => 409, 'message' => 'The Delivery price changed (now ' . intval($pick['fee']) . ' ETB, buyer was charged ' . intval($job['expected_fee']) . ' ETB). No job was made.');
    }
    $r = etel_package_create($pdo, $bridge_user, array(
        'pickup' => $job['base']['pickup'], 'drop' => $job['base']['drop'], 'size' => $job['base']['details']['size'], 'weight_kg' => $job['base']['details']['weight_kg'],
        'vehicle_class' => $pick['vehicle_class'], 'description' => $job['description'], 'recipient_name' => $job['recipient_name'], 'recipient_phone' => $job['recipient_phone'],
        'sender_name' => $job['sender_name'], 'sender_phone' => $job['sender_phone'], 'notes' => trim('Etel Market ' . $job['ref'] . '. ' . $job['notes']),
        'payment_method' => 'telebirr', 'ack_prohibited' => true));
    if (empty($r['ok'])) return array('ok' => false, 'code' => 422, 'message' => isset($r['message']) ? $r['message'] : 'Could not make the job.');
    try {
        $pdo->prepare("UPDATE orders SET payment_status = 'paid', market_ref = ? WHERE id = ? AND market_ref IS NULL")->execute(array($job['ref'], intval($r['order_id'])));
    } catch (Exception $e) {
        error_log('[ETEL] market link tag: ' . $e->getMessage());   // a duplicate ref lost the race: the other job stands
    }
    require_once __DIR__ . '/package_guard.php';
    etel_package_release_paid($pdo, intval($r['order_id']));   // the buyer already paid the Market: now couriers may see it
    $pins = $pdo->prepare('SELECT pickup_pin, delivery_pin FROM orders WHERE id = ?');
    $pins->execute(array(intval($r['order_id'])));
    $pp = $pins->fetch();
    return array('ok' => true, 'repeat' => false, 'order_id' => intval($r['order_id']), 'order_code' => $r['order_code'], 'status' => 'pending', 'delivery_fee' => intval($pick['fee']),
        'pickup_pin' => $pp ? (string) $pp['pickup_pin'] : '', 'delivery_pin' => $pp ? (string) $pp['delivery_pin'] : '');
}

// ---- Step 5a: the Market asks how a job is going (read only, no PINs) ----

// Delivery's own order status -> what the Market is told. A job in transit counts as picked up.
function etel_market_link_status_name($s) {
    $map = array('pending' => 'pending', 'assigned' => 'assigned', 'picked_up' => 'picked_up', 'in_transit' => 'picked_up', 'delivered' => 'delivered', 'cancelled' => 'cancelled');
    return isset($map[$s]) ? $map[$s] : 'pending';
}

// What the Market sends -> array('ref' => market_ref) (same rules as when the job was made), or an error string.
function etel_market_link_status_input($in) {
    if (!is_array($in)) return 'Send the market_ref.';
    $ref = isset($in['market_ref']) ? trim((string) $in['market_ref']) : '';
    if (!preg_match('/^[A-Za-z0-9_-]{3,40}$/', $ref)) return 'market_ref must be 3 to 40 letters, digits, - or _.';
    return array('ref' => $ref);
}

// The answer for one job, or null when there is none. Only status, job code and delivery time: never a PIN, phone or token.
function etel_market_link_status($pdo, $ref) {
    etel_market_link_ensure_schema($pdo);
    $q = $pdo->prepare("SELECT order_code, status, delivered_at FROM orders WHERE market_ref = ? LIMIT 1");
    $q->execute(array($ref));
    $r = $q->fetch();
    if (!$r) return null;
    return array('market_ref' => $ref, 'order_code' => $r['order_code'], 'status' => etel_market_link_status_name($r['status']),
        'delivered_at' => ($r['status'] === 'delivered' && !empty($r['delivered_at'])) ? $r['delivered_at'] : null);
}
