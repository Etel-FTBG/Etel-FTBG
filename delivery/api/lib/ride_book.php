<?php
// ETEL Ride - the booking, cancelling and pricing rules, shared by the Ride app (controllers/RideController.php)
// and ETEL AI (lib/ai_ride.php). One copy, so both always give the same price, the same ride and the same refusal.
// Moved from RideController.php without changing what it does. A refusal ends the request through fail().
require_once __DIR__ . '/schema_helpers.php';
require_once __DIR__ . '/ride_fare.php';
require_once __DIR__ . '/ride_sweeper.php';
require_once __DIR__ . '/ride_offer.php';
require_once __DIR__ . '/ride_promo.php';
require_once __DIR__ . '/ride_price_offer.php';
require_once __DIR__ . '/ride_for_other.php';
require_once __DIR__ . '/ride_quote_cap.php';
require_once __DIR__ . '/ride_quote.php';
require_once __DIR__ . '/../push.php';

function rides_has_vehicle_type_column($pdo) {
    static $has = null;
    if ($has !== null) return $has;
    $has = false;
    try {
        foreach ($pdo->query("SHOW COLUMNS FROM `rides`")->fetchAll() as $c) {
            if (strtolower($c['Field']) === 'vehicle_type') { $has = true; break; }
        }
    } catch (Exception $e) { /* stay false - treat as not migrated yet */ }
    return $has;
}

// Same pattern for migration 026 (rides.surge_applied) - lets the app
// show an honest "Peak surge applied" badge using the surge status
// AT THE TIME the fare was actually calculated, rather than whatever
// the current time happens to be when someone later looks at the ride.
function rides_has_surge_column($pdo) {
    static $has = null;
    if ($has !== null) return $has;
    $has = false;
    try {
        foreach ($pdo->query("SHOW COLUMNS FROM `rides`")->fetchAll() as $c) {
            if (strtolower($c['Field']) === 'surge_applied') { $has = true; break; }
        }
    } catch (Exception $e) { /* stay false - treat as not migrated yet */ }
    return $has;
}

// Same pattern for migration 040 (rides.cancel_reason). Without this,
// the reason a passenger picks when cancelling (js/ride.js's
// showCancelReasons/doCancel already sends it as body.reason) was
// silently discarded - the cancel UPDATE never wrote it anywhere, so a
// cluster of same-day cancellations had no way to be explained after
// the fact.
function rides_has_cancel_reason_column($pdo) {
    static $has = null;
    if ($has !== null) return $has;
    $has = false;
    try {
        foreach ($pdo->query("SHOW COLUMNS FROM `rides`")->fetchAll() as $c) {
            if (strtolower($c['Field']) === 'cancel_reason') { $has = true; break; }
        }
    } catch (Exception $e) { /* stay false - treat as not migrated yet */ }
    return $has;
}

/* Book a ride for this passenger. */
function rides_book($pdo, $u, $body) {
    /* SECURITY: rate-limit booking attempts per passenger, reusing the
       same sliding-window mechanism already built for login/register
       brute-force protection (boot.php's rate_limit_check/_fail). This
       is a different concern from the GET_LOCK below - the lock closes
       an exact-duplicate race between two near-simultaneous requests,
       this catches a SUSTAINED burst of sequential requests (a script
       hammering the endpoint), which the lock alone wouldn't stop since
       each request would acquire+release the lock fine one after
       another. 10 attempts per 5 minutes is generous for legitimate
       retries/double-taps while still blocking real abuse. */
    rate_limit_check($pdo, 'book_ride:' . $u['id'], 10, 300, 300);
    rate_limit_fail($pdo, 'book_ride:' . $u['id']);

    /* CONCURRENCY FIX: "one active ride at a time" was a plain
       SELECT-then-INSERT with no transaction/constraint - two book_ride
       calls milliseconds apart (double-tap, or a client retry after a
       slow response) could both pass the check before either INSERT
       lands, creating two live rides for the same passenger. MySQL
       named lock (GET_LOCK) scoped to this passenger's ID serializes
       concurrent requests from the SAME passenger without touching
       other passengers or needing a schema change. GET_LOCK() is
       session-scoped and auto-releases the moment this request's DB
       connection closes - including via fail()'s/ok()'s internal
       exit() calls, which skip PHP's finally but still tear down the
       connection - so most paths below don't need an explicit
       RELEASE_LOCK for correctness, only for promptness. */
    $bookLockKey = 'book_ride_' . intval($u['id']);
    $lockStmt = $pdo->prepare('SELECT GET_LOCK(?, 5)');
    $lockStmt->execute(array($bookLockKey));
    if (!$lockStmt->fetchColumn()) {
        fail('Still processing your previous request - please wait a moment and try again', 429);
    }
    try {
    $plat = isset($body['pickup_lat'])  ? floatval($body['pickup_lat'])  : 0;
    $plng = isset($body['pickup_lng'])  ? floatval($body['pickup_lng'])  : 0;
    $dlat = isset($body['dropoff_lat']) ? floatval($body['dropoff_lat']) : 0;
    $dlng = isset($body['dropoff_lng']) ? floatval($body['dropoff_lng']) : 0;
    $mkm  = isset($body['manual_km'])   ? floatval($body['manual_km'])   : 0;
    if (!$plat || !$plng) { $pdo->prepare('SELECT RELEASE_LOCK(?)')->execute(array($bookLockKey)); fail('Pickup location is required'); }
    if ((!$dlat || !$dlng) && $mkm <= 0) { $pdo->prepare('SELECT RELEASE_LOCK(?)')->execute(array($bookLockKey)); fail('Set a drop-off place, or choose a distance in km'); }
    /* Service areas: the pickup must be in a served city and the drop-off in the same one (api/lib/service_areas.php). */
    require_once __DIR__ . '/../lib/service_areas.php';
    $areaChk = etel_area_check_trip($pdo, $plat, $plng, $dlat, $dlng);
    if (!$areaChk['ok']) { $pdo->prepare('SELECT RELEASE_LOCK(?)')->execute(array($bookLockKey)); fail($areaChk['message'], 409, array('reason' => $areaChk['reason'], 'message_am' => $areaChk['message_am'])); }
    $paddr = isset($body['pickup_addr'])  ? mb_substr(trim($body['pickup_addr']), 0, 255)  : '';
    $daddr = isset($body['dropoff_addr']) ? mb_substr(trim($body['dropoff_addr']), 0, 255) : '';
    $pm    = isset($body['payment_method']) ? substr(preg_replace('/[^a-z_]/', '', strtolower($body['payment_method'])), 0, 20) : 'cash';
    if ($pm === 'wallet' && !rides_wallet_enabled($pdo, $u['id'])) { $pdo->prepare('SELECT RELEASE_LOCK(?)')->execute(array($bookLockKey)); fail(RIDES_WALLET_SOON_MSG, 400); }
    $vtype = isset($body['vehicle_type']) ? strtolower(trim($body['vehicle_type'])) : 'bajaj';
    $vtype = rides_normalize_vehicle_type($pdo, $vtype);

    /* One active ride at a time */
    $s = $pdo->prepare(
        "SELECT id, status, driver_id, created_at FROM rides
         WHERE passenger_id=? AND status IN ('searching','accepted','in_progress','arrived')
         ORDER BY id DESC LIMIT 1"
    );
    $s->execute(array($u['id']));
    $existing = $s->fetch();
    if ($existing) {
        $pdo->prepare('SELECT RELEASE_LOCK(?)')->execute(array($bookLockKey));
        /* Return the existing ride's ID so the client can offer a "cancel & rebook" action */
        fail(
            'You already have an active ride. Cancel it first.',
            409,
            array('existing_ride_id' => intval($existing['id']), 'existing_ride_status' => $existing['status'])
        );
    }

    /* PRICE-LOCK: check for a valid, unexpired signed quote token
       BEFORE doing any fresh distance/fare computation. This must come
       first and fully substitute for the block below when valid -
       not run afterward as a "does the fresh recompute happen to
       agree" check. An earlier version of this fix verified the token
       but only applied it if the freshly recomputed distance matched
       the token's distance within 0.05km - but GPS/route recalculation
       naturally drifts by more than that between the quote and the
       actual tap on a real device, so that version silently fell back
       to a fresh (and possibly surged) recompute almost every time,
       defeating the whole point. The token itself is what the customer
       was shown and agreed to pay - once its signature and expiry are
       verified, there's nothing left to "double check" against a new
       GPS reading. Trusting it outright is what actually guarantees
       the driver sees the exact number the rider was quoted. */
    $lockedFare = null; $lockedKm = null;
    if (!empty($body['quote_token'])) {
        $decoded = base64_decode((string)$body['quote_token'], true);
        if ($decoded !== false) {
            $parts = explode('|', $decoded);
            if (count($parts) === 6) {
                list($qKm, $qVtype, $qOpenTrip, $qFare, $qExp, $qSig) = $parts;
                $qPayload = $qKm . '|' . $qVtype . '|' . $qOpenTrip . '|' . $qFare . '|' . $qExp;
                $expectedSig = hash_hmac('sha256', $qPayload, TOKEN_SECRET_FINAL);
                $sigOk = hash_equals($expectedSig, $qSig);
                $notExpired = intval($qExp) >= time();
                $vtypeMatches = $qVtype === $vtype;
                if ($sigOk && $notExpired && $vtypeMatches) {
                    $lockedFare = floatval($qFare);
                    $lockedKm = floatval($qKm);
                }
            } else {
            }
        } else {
        }
    }

    if ($mkm > 0 && (!$dlat || !$dlng)) {
        /* Ride by distance: customer pays by km, tells driver where to go */
        $dist = min(100, $mkm);
        $dlat = null; $dlng = null;
        if ($daddr === '') $daddr = 'By distance: ' . $dist . ' km (driver directed on the way)';
    } elseif ($lockedKm !== null) {
        /* Valid locked quote - use exactly what was quoted, skip the
           haversine/route_km reconciliation entirely. */
        $dist = $lockedKm;
    } else {
        /* FARE-QUOTE MISMATCH FIX: this used to always recompute distance
           server-side via straight-line haversine, completely ignoring
           the real road-route distance (from Google Directions) the
           client already computed and used to show the customer their
           fare quote before they confirmed. Straight-line distance is
           essentially always shorter than the real route (roads don't
           go through buildings), so the quoted and charged fares could
           diverge - a customer books expecting ETB209 and the driver's
           side shows ETB287 for the exact same trip. Now uses the
           client-supplied route_km when it's present and passes a basic
           sanity check (must be at least the straight-line distance,
           the true minimum possible, and not absurdly larger than it -
           guards against a tampered value being used to under- or
           over-charge). Falls back to haversine only if route_km is
           missing entirely (e.g. an older cached client). */
        $haversineDist = rides_haversine_km($plat, $plng, $dlat, $dlng);
        if ($haversineDist > 100) fail('Trip distance too large');
        $routeKm = isset($body['route_km']) && $body['route_km'] !== '' ? floatval($body['route_km']) : null;
        if ($routeKm !== null && $routeKm >= $haversineDist && $routeKm <= $haversineDist * 3 + 5) {
            $dist = $routeKm;
        } else {
            $dist = $haversineDist;
        }
    }
    $fareResult = rides_calc_fare($pdo, $dist, $vtype);
    $fare = ($lockedFare !== null) ? $lockedFare : $fareResult['fare'];
    $fare_surge = $fareResult['surge'] ? 1 : 0;

    /* PROMO CODE (lib/ride_promo.php): checked now so the rider hears about a bad code before booking; the real
       discount is worked out on the final fare when the trip ends. */
    $promoRow = null;
    $promoIn = isset($body['promo_code']) ? rides_promo_normalize($body['promo_code']) : '';
    if ($promoIn !== '') {
        $pc = rides_promo_check($pdo, $promoIn, $u['id'], $fare);
        if (!$pc['ok']) { $pdo->prepare('SELECT RELEASE_LOCK(?)')->execute(array($bookLockKey)); fail($pc['error'], 422); }
        $promoRow = $pc['promo'];
    }

    /* PRICE OFFER (lib/ride_price_offer.php): the rider may name their own price for a trip with a destination. It must
       sit inside the allowed band around the quote; drivers then accept it or counter it. */
    $offerIn = (isset($body['offer_fare']) && $body['offer_fare'] !== '') ? round(floatval($body['offer_fare'])) : 0;
    if ($offerIn > 0) {
        if (!rides_offer_price_enabled($pdo)) { $pdo->prepare('SELECT RELEASE_LOCK(?)')->execute(array($bookLockKey)); fail('Price offers are not available right now', 422); }
        $bnd = rides_offer_bounds($pdo, $fare);
        if ($offerIn < $bnd['min'] || $offerIn > $bnd['max']) {
            $pdo->prepare('SELECT RELEASE_LOCK(?)')->execute(array($bookLockKey));
            fail('Your offer must be between ETB ' . $bnd['min'] . ' and ETB ' . $bnd['max'], 422);
        }
        rides_offer_price_ensure($pdo);
    }

    /* CACHE-PROOF SURGE GUARD: if a surge window is active but the client
       sent no valid price-lock token, the customer was almost certainly
       shown a stale un-surged quote by an older cached bundle - booking
       now would charge the surged fare against a price they never agreed
       to. Rather than silently overcharge, reject with a specific signal
       the client can act on (re-quote and show the real price). Skips
       this only when a valid token IS present (customer already saw and
       accepted the real number) or when no surge is active (quote and
       charge match anyway). This enforces price honesty even if the
       device is running an outdated ride-bundle.js that never sends a
       token - the one failure mode static client fixes can't cover. */
    if ($lockedFare === null && $fareResult['surge'] && ($mkm <= 0)) {
        fail('Peak-hour pricing is active. The fare is now ETB ' . round($fareResult['fare']) . '. Please check it, then slide to confirm again.', 409);
    }

    /* Legacy-table support: if the pre-existing rides table has unique
       code columns (ride_code, request_code, code, tracking_code),
       populate them with a generated unique value so inserts do not
       collide on '' (1062 Duplicate entry for key uq_ride_code). */
    $extraCols = array(); $extraVals = array();
    $have = array();
    try {
        foreach ($pdo->query("SHOW COLUMNS FROM `rides`")->fetchAll() as $c) {
            $have[strtolower($c['Field'])] = true;
        }
        foreach (array('ride_code', 'request_code', 'code', 'tracking_code', 'order_code') as $cc) {
            if (isset($have[$cc])) {
                $extraCols[] = "`$cc`";
                $extraVals[] = 'R' . date('ymdHis') . strtoupper(substr(md5(uniqid(mt_rand(), true)), 0, 5));
            }
        }
    } catch (Exception $e) { /* non-fatal */ }

    $cols = "passenger_id, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng,
             pickup_address, dropoff_address, distance_km, fare_estimate, fare_final,
             payment_method, status, expires_at, created_at";
    $ph   = "?,?,?,?,?,?,?,?,?,?,?, 'searching', DATE_ADD(NOW(), INTERVAL 10 MINUTE), NOW()";
    $vals = array($u['id'], $plat, $plng, $dlat, $dlng, $paddr, $daddr,
                  round($dist, 2), $fare, $fare, $pm);
    // vehicle_type only added if migration 025 has actually run on this
    // install - previously this was hardcoded into the fixed column list
    // above, which meant EVERY booking (any vehicle type) threw an
    // uncaught "Unknown column 'vehicle_type'" SQL error and surfaced as
    // the generic "Ride action failed" banner on any install where that
    // migration hadn't been applied yet.
    if (isset($have['vehicle_type'])) {
        $cols .= ', vehicle_type';
        $ph   .= ', ?';
        $vals[] = $vtype;
    }
    if (rides_has_surge_column($pdo)) {
        $cols .= ', surge_applied';
        $ph   .= ', ?';
        $vals[] = $fare_surge;
    }
    if ($extraCols) {
        $cols .= ', ' . implode(', ', $extraCols);
        $ph   .= str_repeat(', ?', count($extraCols));
        $vals  = array_merge($vals, $extraVals);
    }
    if ($promoRow) {
        $cols .= ', promo_id, promo_code';
        $ph   .= ', ?, ?';
        $vals[] = intval($promoRow['id']);
        $vals[] = $promoRow['code'];
    }
    $pdo->prepare("INSERT INTO rides ($cols) VALUES ($ph)")->execute($vals);
    $new_ride_id = intval($pdo->lastInsertId());
    rides_for_other_save($pdo, $new_ride_id, $body);   // booked for someone else (optional)
    if ($offerIn > 0) {
        // fare_final carries the offer, so every driver screen already shows the offered price; fare_estimate keeps the quote
        $pdo->prepare("UPDATE rides SET rider_offer=?, fare_final=? WHERE id=?")->execute(array($offerIn, $offerIn, $new_ride_id));
        $fare = $offerIn;
    }

    /* Push nearby online drivers - this is what actually wakes a driver up
       even if the app is backgrounded or the phone is asleep, unlike the
       in-app poll/SSE + ringtone, which only work while the app is open
       and in the foreground. Best-effort: a driver with no push
       subscription yet, or a push send failure, doesn't block booking. */
    try {
        /* BUG FIX: was pushing every online driver regardless of vehicle
           type - a Moto driver would get a "new ride request nearby"
           push for a Car booking they can't even see or accept in their
           own request list (now fixed above). Filtering to the
           requested vehicle type here too, so drivers only get woken up
           for requests actually meant for them. */
        $nearbyDrivers = $pdo->prepare(
            "SELECT user_id, lat, lng FROM ride_drivers WHERE online = 1 AND lat IS NOT NULL AND lng IS NOT NULL AND last_seen >= DATE_SUB(NOW(), INTERVAL 30 MINUTE) AND (LOWER(vehicle_type) = LOWER(?) OR vehicle_type IS NULL)"
        );
        $nearbyDrivers->execute(array($vtype));
        $inRange = array();
        foreach ($nearbyDrivers->fetchAll() as $rd) {
            $d = rides_haversine_km($plat, $plng, floatval($rd['lat']), floatval($rd['lng']));
            if ($d <= 8) { $rd['km'] = $d; $inRange[] = $rd; }
        }
        // Offer waves: wake the nearest drivers now; the rest are woken once the ride has been open a wave length
        // (rides_offer_escalate, from the passenger's status poll).
        foreach (rides_offer_first_push_targets($pdo, $inRange, $plat, $plng) as $rd) {
            /* Sent AFTER the answer has gone back to the rider's phone (etel_push_send_async), so booking is not held up by a slow push
               service, and every driver's push starts at once instead of one after another. */
            etel_push_send_async($pdo, intval($rd['user_id']), 'New ride request nearby!',
                'ETB ' . number_format($fare, 0) . ' \u2022 ' . round($rd['km'], 1) . ' km away',
                array('type' => 'new_ride_request', 'ride_id' => $new_ride_id, 'url' => 'https://ride.etel.et/driver/'));
        }
    } catch (Exception $e) { error_log('[ETEL][push] nearby-driver push failed: ' . $e->getMessage()); }

    return (array('request_id' => $new_ride_id, 'fare' => $fare, 'distance_km' => round($dist, 2), 'surge' => (bool)$fare_surge));
    } catch (Exception $bookEx) {
        /* Release promptly on a genuine unexpected exception, and show a
           clean message instead of the raw 500 fail_ex would otherwise
           give. The lock would auto-release anyway once this request's
           DB connection tears down, but this is faster and clearer. */
        $pdo->prepare('SELECT RELEASE_LOCK(?)')->execute(array($bookLockKey));
        fail_ex($bookEx, 'Could not book ride', 500);
    }
}

/* Cancel this passenger's ride (a started trip is billed for the distance travelled). */
function rides_cancel($pdo, $u, $body) {
    $id = isset($body['id']) ? intval($body['id']) : (isset($body['ride_id']) ? intval($body['ride_id']) : 0);
    if (!$id) fail('Ride id required');
    $cancelReason = isset($body['reason']) ? trim(substr($body['reason'], 0, 255)) : '';

    /* MID-TRIP CANCEL FIX: previously any cancel (including one on an
       already-in-progress ride, meter running, driver already carrying
       the passenger) just flipped status to 'cancelled' and left
       fare_final untouched - meaning a passenger who started a trip
       quoted at, say, ETB300 to the full destination and then asked to
       be let out halfway either got billed nothing (driver unfairly
       eats the trip) or, wherever fare_final got read downstream,
       could show the full destination price for a trip that was never
       finished. Now: if the ride is actually in_progress (real
       distance was covered), a "cancel" from here behaves like an
       early "Arrived" - it bills the real GPS-tracked distance so
       far, using the exact same traveled-km fare logic as a normal
       completion, and moves to 'arrived' so the usual payment-confirm
       screen picks it up. A ride that hasn't started moving yet
       (searching/accepted, nothing traveled) still cancels for free -
       nothing was actually provided. */
    $chk = $pdo->prepare("SELECT status FROM rides WHERE id=? AND passenger_id=?");
    $chk->execute(array($id, $u['id']));
    $chkRow = $chk->fetch();
    if (!$chkRow) fail('Ride not found');
    if (in_array($chkRow['status'], array('completed', 'cancelled', 'arrived'), true)) {
        fail('Ride cannot be cancelled - the driver has already arrived and billed this trip. Please confirm payment instead.');
    }

    if ($chkRow['status'] === 'in_progress') {
        $vtypeCol = rides_has_vehicle_type_column($pdo) ? ', vehicle_type' : '';
        rides_ensure_wait_columns($pdo);
        $s = $pdo->prepare("SELECT id, driver_id, open_trip, traveled_km, distance_km, fare_final, wait_active, wait_started_at, wait_seconds_total" . $vtypeCol . "
                            FROM rides WHERE id=? AND passenger_id=? AND status='in_progress'");
        $s->execute(array($id, $u['id']));
        $r = $s->fetch();
        if (!$r) fail('Ride not found');
        $vtype = !empty($r['vehicle_type']) ? $r['vehicle_type'] : rides_driver_own_vtype($pdo, $r['driver_id']);
        if (intval($r['wait_active']) === 1) {
            $elapsed = $r['wait_started_at'] ? max(0, time() - strtotime($r['wait_started_at'])) : 0;
            $r['wait_seconds_total'] = intval($r['wait_seconds_total']) + $elapsed;
            $r['wait_active'] = 0;
            $pdo->prepare("UPDATE rides SET wait_active=0, wait_started_at=NULL, wait_seconds_total=? WHERE id=?")
                ->execute(array($r['wait_seconds_total'], $id));
        }
        $waitMinutes = rides_current_wait_minutes($r);
        $isOpenTrip = intval($r['open_trip']) === 1;
        $traveled = round(floatval($r['traveled_km']), 2);
        $finalSurge = null;
        if ($traveled > 0.1) {
            $km = $traveled;
            $fareResult = rides_calc_fare($pdo, $km, $vtype, $isOpenTrip, $waitMinutes);
        } else {
            // Ended without the customer moving: they pay the base fare (plus real waiting time) only.
            $km = 0;
            $fareResult = rides_calc_fare_no_move($pdo, $vtype, $isOpenTrip, $waitMinutes);
        }
        $fare = $fareResult['fare'];
        $finalSurge = $fareResult['surge'] ? 1 : 0;
        $waitEtb = $fareResult['breakdown']['wait_etb'];
        $breakdownForUi = rides_fare_breakdown_for_ui($fareResult);
        if ($traveled <= 0.1) $breakdownForUi['no_movement'] = true;
        $breakdownJson = json_encode($breakdownForUi);
        if ($finalSurge !== null && rides_has_surge_column($pdo)) {
            $pdo->prepare("UPDATE rides SET status='arrived', arrived_at=NOW(), distance_km=?, fare_final=?, surge_applied=?, fare_breakdown_json=? WHERE id=?")
                ->execute(array($km, $fare, $finalSurge, $breakdownJson, $id));
        } else {
            $pdo->prepare("UPDATE rides SET status='arrived', arrived_at=NOW(), distance_km=?, fare_final=?, fare_breakdown_json=? WHERE id=?")
                ->execute(array($km, $fare, $breakdownJson, $id));
        }
        $fare = rides_quote_cap_apply($pdo, $id, $fare);
        rides_flag_fare_review($pdo, $id, $u['id'], $fare, $km);
        $fare = rides_promo_apply_to_arrived($pdo, $id);
        return (array('cancelled' => true, 'ended_early' => true, 'fare_final' => $fare,
                 'message' => ($km > 0 ? 'Trip ended early - billed for the ' . $km . ' km actually travelled (ETB ' . round($fare, 2) . '), not the full planned distance.' : 'Trip ended without moving - billed the base fare only (ETB ' . round($fare, 2) . ').')));
    }

    if ($cancelReason !== '' && rides_has_cancel_reason_column($pdo)) {
        $n = $pdo->prepare(
            "UPDATE rides SET status='cancelled', cancelled_at=NOW(), cancel_reason=?
             WHERE id=? AND passenger_id=? AND status NOT IN ('completed','cancelled','arrived')");
        $n->execute(array($cancelReason, $id, $u['id']));
    } else {
        $n = $pdo->prepare(
            "UPDATE rides SET status='cancelled', cancelled_at=NOW()
             WHERE id=? AND passenger_id=? AND status NOT IN ('completed','cancelled','arrived')");
        $n->execute(array($id, $u['id']));
    }
    if (!$n->rowCount()) fail('Ride cannot be cancelled - the driver has already arrived and billed this trip. Please confirm payment instead.');
    return (array('cancelled' => true));
}

function rides_gen_share_token() {
    try {
        return bin2hex(random_bytes(14));
    } catch (Exception $e) {
        return substr(md5(uniqid(mt_rand(), true)), 0, 28);
    }
}
