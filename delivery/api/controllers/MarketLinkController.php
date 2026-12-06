<?php
// Market -> Delivery link, step 2: market_delivery_quote
//
// Called by Etel Market (server to server) to ask what a parcel from a shop to a buyer would cost. It only answers a price:
// no order, no PIN, no money. Order of checks: service key, then the switch (off by default), then the quote.
//
//   action:  market_delivery_quote
//   header:  X-Etel-Service-Key: <ETELID_SERVICE_KEY>
//   body:    { pickup: {lat, lng, address?}, drop: {lat, lng, address?}, weight_kg?, size? }
//   answer:  { currency, fee, vehicle_class, label, distance_km, eta_min, options: [{vehicle_class, label, fee}] }
require_once __DIR__ . '/../lib/market_link.php';

switch ($action) {
    case 'market_delivery_quote': {
        etel_market_link_require_key();
        if (!etel_market_link_is_on(etel_env('MARKET_LINK_ENABLED', 'CFG_MARKET_LINK_ENABLED', '0'))) fail('The Market delivery link is not switched on.', 503);
        $in = etel_market_link_input($body);
        if (is_string($in)) fail($in, 400);
        $pdo = db();
        $q = etel_package_quote($pdo, $in['pickup'], $in['drop'], $in['details']);
        if (empty($q['ok'])) fail(isset($q['message']) ? $q['message'] : 'No price for this trip.', 422);
        $pick = etel_market_link_pick($q);
        if (!$pick) fail('No vehicle can carry this parcel.', 422);
        ok(etel_market_link_answer($q, $pick));
        break;
    }
    case 'market_delivery_create': {
        // Step 4: make the job for a paid Market order. Order of checks: service key, then the jobs switch (off by default), then the bridge account.
        etel_market_link_require_key();
        if (!etel_market_link_is_on(etel_env('MARKET_JOBS_ENABLED', 'CFG_MARKET_JOBS_ENABLED', '0'))) fail('Market delivery jobs are not switched on.', 503);
        $job = etel_market_link_job_input($body);
        if (is_string($job)) fail($job, 400);
        $pdo = db();
        $bid = intval(etel_env('MARKET_BRIDGE_USER_ID', 'CFG_MARKET_BRIDGE_USER_ID', '0'));
        if ($bid <= 0) fail('The Market account is not set up on Delivery (MARKET_BRIDGE_USER_ID).', 500);
        $bs = $pdo->prepare("SELECT id, name, phone FROM users WHERE id = ? AND active = 1 AND role = 'customer' LIMIT 1");
        $bs->execute(array($bid));
        $bridge = $bs->fetch();
        if (!$bridge) fail('The Market account on Delivery is missing or switched off.', 500);
        if ($job['sender_name'] === '') $job['sender_name'] = 'Etel Market';
        if ($job['sender_phone'] === '') $job['sender_phone'] = $bridge['phone'];
        $r = etel_market_link_create($pdo, $bridge, $job);
        if (empty($r['ok'])) fail($r['message'], intval($r['code']));
        unset($r['ok']);
        ok($r);
        break;
    }
    case 'market_delivery_status': {
        // Step 5a: how is the job for this Market order going? Read only. Same checks as making the job: service key, then the switch.
        etel_market_link_require_key();
        if (!etel_market_link_is_on(etel_env('MARKET_JOBS_ENABLED', 'CFG_MARKET_JOBS_ENABLED', '0'))) fail('Market delivery jobs are not switched on.', 503);
        $in = etel_market_link_status_input($body);
        if (is_string($in)) fail($in, 400);
        $st = etel_market_link_status(db(), $in['ref']);
        if (!$st) fail('No Delivery job for this order.', 404);
        ok($st);
        break;
    }
}
