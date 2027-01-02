<?php
// ETEL Ride - vehicle types and the fare estimate with its signed price lock, shared by the Ride app and ETEL AI.
// Moved from RideController.php without changing what it does.
require_once __DIR__ . '/ride_fare.php';

/* The vehicle types, what they cost and how far the nearest driver is. */
function rides_vehicle_list($pdo, $body) {
    $rows = array();
    try {
        $stmt = $pdo->query("SELECT vehicle_type, base_fare FROM ride_fare_rules WHERE active=1 ORDER BY id ASC");
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
    } catch (Exception $e) { /* fall through to default below */ }
    if (!$rows) {
        // Same fallback set/order as the driver picker's own default,
        // with the same base fares rides_calc_fare() would use if
        // ride_fare_rules is empty/missing.
        $rows = array(
            array('vehicle_type' => 'bajaj',   'base_fare' => 120.00),
            array('vehicle_type' => 'moto',    'base_fare' => 138.00),
            array('vehicle_type' => 'car',     'base_fare' => 180.00),
            array('vehicle_type' => 'minibus', 'base_fare' => 156.00),
        );
    }
    $types = array();
    $baseFares = array();
    foreach ($rows as $row) {
        $types[] = $row['vehicle_type'];
        $baseFares[$row['vehicle_type']] = floatval($row['base_fare']);
    }
    /* Availability per type: how many drivers of that type are online
       right now. Lets the booking screen grey out a type with nobody
       to serve it, instead of letting a customer book a ride that will
       just sit in 'searching' forever - which is exactly what happens
       today if e.g. only a Qute driver is registered and a customer
       books Bajaj: the ride is created, no Bajaj driver exists to see
       it, and the customer just watches "Connecting..." with no
       explanation. Counts ONLINE drivers specifically (not just
       registered), since a registered-but-offline driver can't accept
       anything either.

       BUG FIX: this must seed every known type at 0 first. The GROUP BY
       query only returns rows for types that HAVE at least one online
       driver right now - a type with zero online drivers (or zero
       drivers ever registered) simply never appears in that result set
       at all. The client's availability check originally treated "not
       in the list" as "unknown, so allow" (a safe default for when the
       whole feature fails) - but that made every type with truly zero
       drivers look exactly like "data unavailable," so nothing ever
       actually got disabled. Seeding zeros up front means a genuinely
       absent type reads as 0, not missing. */
    $availability = array();
    foreach ($types as $t) { $availability[$t] = 0; }
    $availabilityKnown = true;
    try {
        $avStmt = $pdo->query("SELECT LOWER(vehicle_type) AS vehicle_type, COUNT(*) AS n FROM ride_drivers WHERE online=1 GROUP BY LOWER(vehicle_type)");
        foreach ($avStmt->fetchAll(PDO::FETCH_ASSOC) as $av) {
            $availability[$av['vehicle_type']] = intval($av['n']);
        }
    } catch (Exception $e) {
        $availabilityKnown = false; /* query itself failed - tell the client so it can
                                        fall back to "allow everything" rather than
                                        reading the seeded zeros as real unavailability */
    }
    /* Per-type rates, so the booking screen can show what a trip will cost for EACH vehicle
       without keeping its own copy of the numbers (the client's built-in table drifts whenever an
       admin edits a rate). Same source the fare engine uses, fallbacks included. */
    $rates = array();
    foreach ($types as $t) {
        $fr = rides_fare_rule($pdo, strtolower($t));
        $rates[$t] = array('base' => $fr['base_fare'], 'per_km' => $fr['per_km_rate'], 'per_km_open' => $fr['per_km_rate_open'],
                           'min_fare' => $fr['min_fare'], 'min_fare_short' => $fr['min_fare_short_trip']);
    }
    /* Pickup-to-nearest-driver estimate per type (only when the caller sends the pickup point).
       Same freshness rule as the rider's nearby-drivers map: online and seen in the last 3 minutes.
       About 20 km/h through town plus a minute to get moving; shown to riders as "~N min". */
    $eta = array();
    $plat = isset($_GET['pickup_lat']) ? floatval($_GET['pickup_lat']) : (isset($body['pickup_lat']) ? floatval($body['pickup_lat']) : 0);
    $plng = isset($_GET['pickup_lng']) ? floatval($_GET['pickup_lng']) : (isset($body['pickup_lng']) ? floatval($body['pickup_lng']) : 0);
    if ($plat && $plng) {
        try {
            $ds = $pdo->query("SELECT LOWER(vehicle_type) AS vt, lat, lng FROM ride_drivers
                               WHERE online=1 AND lat IS NOT NULL AND lng IS NOT NULL
                                 AND last_seen >= DATE_SUB(NOW(), INTERVAL 3 MINUTE)");
            $nearest = array();
            foreach ($ds->fetchAll(PDO::FETCH_ASSOC) as $d) {
                $km = rides_haversine_km($plat, $plng, floatval($d['lat']), floatval($d['lng']));
                if (!isset($nearest[$d['vt']]) || $km < $nearest[$d['vt']]) $nearest[$d['vt']] = $km;
            }
            foreach ($nearest as $vt => $km) {
                if ($km <= 15) $eta[$vt] = max(1, (int)ceil($km * 3) + 1);
            }
        } catch (Exception $e) { /* no ETA: the screen just omits it */ }
    }
    require_once __DIR__ . '/../lib/ride_vehicle_seats.php';   // passenger seats per vehicle (set by the admin; the driver is not counted)
    return (array('vehicle_types' => $types, 'base_fares' => $baseFares, 'rates' => $rates, 'eta_min' => $eta, 'seats' => etel_vehicle_seats_map($pdo),
             'driver_availability' => $availability, 'availability_known' => $availabilityKnown));
}

/* One fare estimate with its signed price lock (book_ride honours it). */
function rides_quote($pdo, $body) {
    $km = isset($body['distance_km']) ? floatval($body['distance_km'])
        : (isset($_GET['distance_km']) ? floatval($_GET['distance_km']) : 0);
    if ($km <= 0) fail('distance_km is required');
    if ($km > 100) $km = 100;
    $vtype = isset($body['vehicle_type']) ? strtolower(trim($body['vehicle_type']))
        : (isset($_GET['vehicle_type']) ? strtolower(trim($_GET['vehicle_type'])) : 'bajaj');
    $vtype = rides_normalize_vehicle_type($pdo, $vtype);
    $openTrip = !empty($body['open_trip']) || !empty($_GET['open_trip']);
    $result = rides_calc_fare($pdo, $km, $vtype, $openTrip);
    /* PRICE-LOCK: package this exact quote (fare + the inputs that
       produced it) into a signed, short-lived token the client can hand
       back to book_ride. Without this, book_ride independently
       recomputes rides_calc_fare() a second time at the moment the
       user actually confirms - and since surge is evaluated live
       against the current clock, a peak window starting in the gap
       between "customer is looking at the quote" and "customer taps
       confirm" silently changes the price with no warning, so what the
       driver sees can differ from what the customer was shown. Signed
       with the same secret used for auth tokens so it can't be forged
       client-side to request a cheaper fare than what was actually
       quoted. 240s expiry (was 90s: riders who read the quote for a minute were refused): long enough for a real confirm, short enough
       that surge windows can't be gamed by holding a quote open.
       distance_km and vehicle_type are baked into the signature too,
       so the token can't be replayed against a different route or
       vehicle type than the one it was quoted for. */
    $quoteExp = time() + 240;
    $quotePayload = round($km, 4) . '|' . $vtype . '|' . ($openTrip ? 1 : 0) . '|' . $result['fare'] . '|' . $quoteExp;
    $quoteSig = hash_hmac('sha256', $quotePayload, TOKEN_SECRET_FINAL);
    $quoteToken = base64_encode($quotePayload . '|' . $quoteSig);
    return (array('fare' => $result['fare'], 'vehicle_type' => $vtype,
             'distance_km' => round($km, 2), 'surge' => $result['surge'],
             /* Actual live multiplier, not just the boolean - the quote
                screen's surge badge used to hardcode "1.3x" in the HTML
                regardless of what's really active, which is wrong for
                any admin-configured window using a different number. */
             'surge_mult' => $result['breakdown']['surge_mult'],
             'quote_token' => $quoteToken, 'quote_expires_in' => 240));
}
