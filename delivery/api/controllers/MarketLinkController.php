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
}
