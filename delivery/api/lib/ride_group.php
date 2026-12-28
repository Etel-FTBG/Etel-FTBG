<?php
/**
 * ETEL Ride - Group trips (shared rides).
 *
 * Two ways to start one:
 *   - a RIDER starts a group (same pickup area, same place to go); others near the pickup join; when it is full, or the
 *     organiser taps "Find a driver", ONE ride is posted to the drivers for the whole group.
 *   - a DRIVER posts a trip on his way (where he is, where he goes, seats); riders near him see the price and the seats
 *     left and join. The first rider to join makes the driver's ride (already accepted).
 *
 * Money: the trip has ONE total fare (the same fare a single rider would pay for that distance). Every rider pays an equal
 * share: 2 riders = 1/2 each, 3 = 1/3, 4 = 1/4. The driver collects the shares in cash and earns the total, so the existing
 * ride flow (start, arrive, confirm, commission, receipt) runs unchanged on ONE rides row. The organiser (or the first rider
 * to join a driver's trip) is the "lead" on that rides row; the other riders are listed on the group.
 *
 * Tables: ride_groups, ride_group_members (created on first use).
 */
if (!defined('APP_VER')) { http_response_code(403); exit; }

if (!function_exists('ride_group_ensure')) {

function ride_group_ensure($pdo) {
    static $done = false;
    if ($done) return;
    $pdo->exec("CREATE TABLE IF NOT EXISTS ride_groups (
        id INT AUTO_INCREMENT PRIMARY KEY,
        kind VARCHAR(10) NOT NULL DEFAULT 'rider',
        creator_id INT NOT NULL,
        driver_id INT DEFAULT NULL,
        ride_id INT DEFAULT NULL,
        vehicle_type VARCHAR(30) NOT NULL DEFAULT 'car',
        seats_total TINYINT NOT NULL DEFAULT 3,
        pickup_lat DECIMAL(10,7) NOT NULL,
        pickup_lng DECIMAL(10,7) NOT NULL,
        pickup_address VARCHAR(255) NOT NULL DEFAULT '',
        dropoff_lat DECIMAL(10,7) NOT NULL,
        dropoff_lng DECIMAL(10,7) NOT NULL,
        dropoff_address VARCHAR(255) NOT NULL DEFAULT '',
        distance_km DECIMAL(8,2) NOT NULL DEFAULT 0,
        total_fare DECIMAL(10,2) NOT NULL DEFAULT 0,
        status VARCHAR(12) NOT NULL DEFAULT 'open',
        depart_at DATETIME DEFAULT NULL,
        expires_at DATETIME NOT NULL,
        created_at DATETIME NOT NULL,
        KEY idx_rg_status (status, expires_at),
        KEY idx_rg_creator (creator_id),
        KEY idx_rg_ride (ride_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("CREATE TABLE IF NOT EXISTS ride_group_members (
        id INT AUTO_INCREMENT PRIMARY KEY,
        group_id INT NOT NULL,
        user_id INT NOT NULL,
        pickup_lat DECIMAL(10,7) NOT NULL,
        pickup_lng DECIMAL(10,7) NOT NULL,
        pickup_address VARCHAR(255) NOT NULL DEFAULT '',
        status VARCHAR(10) NOT NULL DEFAULT 'joined',
        joined_at DATETIME NOT NULL,
        UNIQUE KEY uq_rgm (group_id, user_id),
        KEY idx_rgm_user (user_id, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    // each rider's own drop-off (NULL = the group's drop-off: groups made before this existed)
    $have = array();
    foreach ($pdo->query("SHOW COLUMNS FROM ride_group_members")->fetchAll(PDO::FETCH_ASSOC) as $c) { $have[strtolower($c['Field'])] = true; }
    if (!isset($have['dropoff_lat'])) {
        $pdo->exec("ALTER TABLE ride_group_members ADD COLUMN dropoff_lat DECIMAL(10,7) NULL, ADD COLUMN dropoff_lng DECIMAL(10,7) NULL,
                    ADD COLUMN dropoff_address VARCHAR(255) NOT NULL DEFAULT '', ADD COLUMN dropoff_km DECIMAL(8,2) NULL");
    }
    // a driver can lock the seats of his trip (no more riders may join)
    $haveG = array();
    foreach ($pdo->query("SHOW COLUMNS FROM ride_groups")->fetchAll(PDO::FETCH_ASSOC) as $c) { $haveG[strtolower($c['Field'])] = true; }
    if (!isset($haveG['locked'])) { $pdo->exec("ALTER TABLE ride_groups ADD COLUMN locked TINYINT NOT NULL DEFAULT 0"); }
    $done = true;
}

/* Most seats a group may offer for a vehicle type (0 = not allowed). */
function ride_group_max_seats($vtype) {
    $v = strtolower((string)$vtype);
    if ($v === 'moto') return 0;
    $max = ($v === 'bajaj' || $v === 'qute') ? 3 : 4;
    if (function_exists('db')) {   // the admin's seat number for this vehicle (Admin > Pricing), never more than 4 for a group
        try { require_once __DIR__ . '/ride_vehicle_seats.php'; $max = max(2, min(4, etel_vehicle_seats_of(db(), $v))); } catch (Exception $e) { /* old limits */ }
    }
    $cap = function_exists('ride_group_admin_seat_cap') ? ride_group_admin_seat_cap() : 0;   // Admin > Ride > Group trips > limits
    return ($cap >= 2 && $cap < $max) ? $cap : $max;
}

/* Admin switch (Admin > Ride > Group trips): off pauses new groups, joins and driver posts. Running groups carry on. */
function ride_group_enabled($pdo) {
    require_once __DIR__ . '/ride_fare.php';
    return intval(rides_rule_value($pdo, 'ride_group_on', 1)) !== 0;
}

function ride_group_radius_km($pdo) {
    require_once __DIR__ . '/ride_fare.php';
    return max(0.5, min(15, floatval(rides_rule_value($pdo, 'ride_group_radius_km', 3))));
}

/* One equal share. The lead rider absorbs the rounding so the shares always add up to the total. */
function ride_group_share($total, $n) {
    $n = max(1, intval($n));
    return round(floatval($total) / $n);
}
function ride_group_lead_share($total, $n) {
    $n = max(1, intval($n));
    return round(floatval($total) - ride_group_share($total, $n) * ($n - 1));
}
function ride_group_fraction($n) {
    $n = intval($n);
    return $n >= 2 ? '1/' . $n : '1/1';
}

function ride_group_active_ride_statuses() { return "'searching','accepted','in_progress','arrived'"; }

function ride_group_get($pdo, $gid) {
    $s = $pdo->prepare("SELECT * FROM ride_groups WHERE id=? LIMIT 1");
    $s->execute(array(intval($gid)));
    $g = $s->fetch(PDO::FETCH_ASSOC);
    return $g ? $g : null;
}

function ride_group_members($pdo, $gid) {
    $s = $pdo->prepare("SELECT m.user_id, m.pickup_lat, m.pickup_lng, m.pickup_address, m.dropoff_lat, m.dropoff_lng, m.dropoff_address, m.dropoff_km, m.joined_at, u.name, u.phone
                        FROM ride_group_members m JOIN users u ON u.id = m.user_id
                        WHERE m.group_id=? AND m.status='joined' ORDER BY m.joined_at ASC, m.id ASC");
    $s->execute(array(intval($gid)));
    return $s->fetchAll(PDO::FETCH_ASSOC);
}

function ride_group_ride($pdo, $g) {
    if (empty($g['ride_id'])) return null;
    $s = $pdo->prepare("SELECT id, status, driver_id, passenger_id, fare_final FROM rides WHERE id=? LIMIT 1");
    $s->execute(array(intval($g['ride_id'])));
    $r = $s->fetch(PDO::FETCH_ASSOC);
    return $r ? $r : null;
}

/* The total fare: once a ride exists it is the ride's fare (a driver's counter offer then moves every share with it). */
function ride_group_total($g, $ride) {
    if ($ride && floatval($ride['fare_final']) > 0) return floatval($ride['fare_final']);
    return floatval($g['total_fare']);
}

/* open | finding | driver_coming | on_trip | done | cancelled | expired */
function ride_group_state($g, $ride) {
    if ($g['status'] === 'cancelled') return 'cancelled';
    if ($ride) {
        $st = $ride['status'];
        if ($st === 'searching') return 'finding';
        if ($st === 'accepted') return 'driver_coming';
        if ($st === 'in_progress' || $st === 'arrived') return 'on_trip';
        if ($st === 'completed') return 'done';
        return 'cancelled';
    }
    if (strtotime($g['expires_at']) < time()) return 'expired';
    return 'open';
}

function ride_group_is_live($state) {
    return in_array($state, array('open', 'finding', 'driver_coming', 'on_trip'), true);
}

/* Seats can be taken only while the group is open, or a driver's trip has not started yet. */
function ride_group_can_join($g, $ride, $state) {
    if ($state === 'open') return true;
    return $g['kind'] === 'driver' && $state === 'driver_coming';
}

/* The group a rider is already in (organiser or member) that is still going on, or null. */
function ride_group_user_live_group($pdo, $uid) {
    ride_group_ensure($pdo);
    $s = $pdo->prepare("SELECT g.* FROM ride_groups g JOIN ride_group_members m ON m.group_id = g.id
                        WHERE m.user_id=? AND m.status='joined' AND g.status <> 'cancelled' ORDER BY g.id DESC LIMIT 5");
    $s->execute(array(intval($uid)));
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $g) {
        $state = ride_group_state($g, ride_group_ride($pdo, $g));
        if (ride_group_is_live($state)) return $g;
    }
    return null;
}

function ride_group_user_has_active_ride($pdo, $uid) {
    $s = $pdo->prepare("SELECT id FROM rides WHERE passenger_id=? AND status IN (" . ride_group_active_ride_statuses() . ") LIMIT 1");
    $s->execute(array(intval($uid)));
    return (bool)$s->fetchColumn();
}

/* The driver's open posted trip (no ride yet or one not started), or null. */
function ride_group_driver_live_group($pdo, $uid) {
    ride_group_ensure($pdo);
    $s = $pdo->prepare("SELECT * FROM ride_groups WHERE kind='driver' AND driver_id=? AND status <> 'cancelled' ORDER BY id DESC LIMIT 5");
    $s->execute(array(intval($uid)));
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $g) {
        $state = ride_group_state($g, ride_group_ride($pdo, $g));
        if (ride_group_is_live($state)) return $g;
    }
    return null;
}

/* Same unique-code columns book_ride fills for old table layouts. */
function ride_group_insert_ride($pdo, $g, $lead, $driverId) {
    require_once __DIR__ . '/ride_price_offer.php';
    rides_offer_price_ensure($pdo);
    $have = array();
    foreach ($pdo->query("SHOW COLUMNS FROM `rides`")->fetchAll() as $c) { $have[strtolower($c['Field'])] = true; }
    $total = round(floatval($g['total_fare']), 2);
    $cols = "passenger_id, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, pickup_address, dropoff_address,
             distance_km, fare_estimate, fare_final, payment_method, status, expires_at, created_at";
    $ph   = "?,?,?,?,?,?,?,?,?,?,'cash',?, DATE_ADD(NOW(), INTERVAL 10 MINUTE), NOW()";
    $vals = array(intval($lead['user_id']), $lead['pickup_lat'], $lead['pickup_lng'], $g['dropoff_lat'], $g['dropoff_lng'],
                  $lead['pickup_address'], $g['dropoff_address'], $g['distance_km'], $total, $total,
                  $driverId ? 'accepted' : 'searching');
    if (isset($have['vehicle_type'])) { $cols .= ', vehicle_type'; $ph .= ', ?'; $vals[] = $g['vehicle_type']; }
    foreach (array('ride_code', 'request_code', 'code', 'tracking_code', 'order_code') as $cc) {
        if (isset($have[$cc])) { $cols .= ", `$cc`"; $ph .= ', ?'; $vals[] = 'R' . date('ymdHis') . strtoupper(substr(md5(uniqid(mt_rand(), true)), 0, 5)); }
    }
    if ($driverId) {
        // a driver's own trip: he is already on it and the fare is agreed
        $cols .= ', driver_id, assigned_at, agreed_fare'; $ph .= ', ?, NOW(), ?'; $vals[] = intval($driverId); $vals[] = $total;
    } else {
        // posted to drivers as a price offer equal to the total, so the driver's accept locks that fare in
        $cols .= ', rider_offer'; $ph .= ', ?'; $vals[] = $total;
    }
    $pdo->prepare("INSERT INTO rides ($cols) VALUES ($ph)")->execute($vals);
    $rid = intval($pdo->lastInsertId());
    $pdo->prepare("UPDATE ride_groups SET ride_id=? WHERE id=?")->execute(array($rid, intval($g['id'])));
    return $rid;
}

/* Wake the nearest online drivers for a group's ride (same waves as book_ride). */
function ride_group_push_drivers($pdo, $g, $rideId) {
    try {
        require_once __DIR__ . '/ride_fare.php';
        require_once __DIR__ . '/ride_offer.php';
        $q = $pdo->prepare("SELECT user_id, lat, lng FROM ride_drivers WHERE online = 1 AND lat IS NOT NULL AND lng IS NOT NULL
                            AND last_seen >= DATE_SUB(NOW(), INTERVAL 30 MINUTE) AND (LOWER(vehicle_type) = LOWER(?) OR vehicle_type IS NULL)");
        $q->execute(array($g['vehicle_type']));
        $in = array();
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $rd) {
            $d = rides_haversine_km(floatval($g['pickup_lat']), floatval($g['pickup_lng']), floatval($rd['lat']), floatval($rd['lng']));
            if ($d <= 8) { $rd['km'] = $d; $in[] = $rd; }
        }
        foreach (rides_offer_first_push_targets($pdo, $in, floatval($g['pickup_lat']), floatval($g['pickup_lng'])) as $rd) {
            etel_push_send_async($pdo, intval($rd['user_id']), 'Group trip request nearby!',
                'ETB ' . number_format(floatval($g['total_fare']), 0) . ' total - ' . round($rd['km'], 1) . ' km away',
                array('type' => 'new_ride_request', 'ride_id' => $rideId, 'url' => 'https://ride.etel.et/driver/'));
        }
    } catch (Exception $e) { error_log('[ETEL][group] driver push failed: ' . $e->getMessage()); }
}

/* After somebody leaves: the first remaining rider becomes the lead on the rides row (or the ride is cancelled when nobody is left). */
function ride_group_resync_lead($pdo, $g) {
    $ride = ride_group_ride($pdo, $g);
    if (!$ride || !in_array($ride['status'], array('searching', 'accepted'), true)) return;
    $mem = ride_group_members($pdo, $g['id']);
    if (!$mem) {
        $pdo->prepare("UPDATE rides SET status='cancelled' WHERE id=? AND status IN ('searching','accepted')")->execute(array(intval($ride['id'])));
        if ($g['kind'] === 'driver') { $pdo->prepare("UPDATE ride_groups SET ride_id=NULL WHERE id=?")->execute(array(intval($g['id']))); }
        return;
    }
    $lead = $mem[0];
    if (intval($lead['user_id']) !== intval($ride['passenger_id'])) {
        $pdo->prepare("UPDATE rides SET passenger_id=?, pickup_lat=?, pickup_lng=?, pickup_address=? WHERE id=?")
            ->execute(array(intval($lead['user_id']), $lead['pickup_lat'], $lead['pickup_lng'], $lead['pickup_address'], intval($ride['id'])));
    }
}

/* A group as the app shows it. $uid is the viewer (for "is_mine" and "price if I join"). */
function ride_group_view($pdo, $g, $uid, $forDriver = false) {
    $ride = ride_group_ride($pdo, $g);
    $mem = ride_group_members($pdo, $g['id']);
    $n = count($mem);
    $state = ride_group_state($g, $ride);
    $total = ride_group_total($g, $ride);
    $seats = intval($g['seats_total']);
    $isMember = false; $isLead = false; $myShare = null;
    $people = array();
    require_once __DIR__ . '/ride_group_pay.php';
    $paidMap = ride_group_paid_map($pdo, $g['id']);
    foreach ($mem as $i => $m) {
        $first = trim(strtok((string)$m['name'], ' '));
        $mine = intval($m['user_id']) === intval($uid);
        if ($mine) { $isMember = true; $isLead = ($i === 0); }
        $row = array('name' => $first !== '' ? $first : 'Rider', 'me' => $mine, 'lead' => ($i === 0),
                     'share' => $i === 0 ? ride_group_lead_share($total, $n) : ride_group_share($total, $n),
                     'paid' => isset($paidMap[intval($m['user_id'])]),
                     'pickup_address' => $m['pickup_address'], 'dropoff_address' => $m['dropoff_address'] !== '' && $m['dropoff_address'] !== null ? $m['dropoff_address'] : $g['dropoff_address']);
        if ($mine) $myShare = $row['share'];
        if ($forDriver) {
            $row['user_id'] = intval($m['user_id']);
            $row['phone'] = $m['phone']; $row['pickup_lat'] = floatval($m['pickup_lat']); $row['pickup_lng'] = floatval($m['pickup_lng']);
            $hasD = ($m['dropoff_lat'] !== null && $m['dropoff_lng'] !== null);
            $row['dropoff_lat'] = $hasD ? floatval($m['dropoff_lat']) : floatval($g['dropoff_lat']);
            $row['dropoff_lng'] = $hasD ? floatval($m['dropoff_lng']) : floatval($g['dropoff_lng']);
        }
        $people[] = $row;
    }
    $out = array(
        'id' => intval($g['id']), 'kind' => $g['kind'], 'state' => $state, 'vehicle_type' => $g['vehicle_type'],
        'pickup_address' => $g['pickup_address'], 'dropoff_address' => $g['dropoff_address'],
        'pickup_lat' => floatval($g['pickup_lat']), 'pickup_lng' => floatval($g['pickup_lng']),
        'dropoff_lat' => floatval($g['dropoff_lat']), 'dropoff_lng' => floatval($g['dropoff_lng']),
        'distance_km' => floatval($g['distance_km']), 'total_fare' => round($total),
        'seats_total' => $seats, 'riders' => $n, 'seats_left' => max(0, $seats - $n),
        'share_now' => $n > 0 ? ride_group_share($total, $n) : round($total),
        'share_if_join' => ride_group_share($total, $n + 1),
        'share_when_full' => ride_group_share($total, $seats),
        'fraction_when_full' => ride_group_fraction($seats),
        'depart_at' => $g['depart_at'], 'expires_at' => $g['expires_at'],
        'is_member' => $isMember, 'is_lead' => $isLead, 'my_share' => $myShare,
        'is_creator' => intval($g['creator_id']) === intval($uid), 'people' => $people,
        'wallet_paid' => round(array_sum($paidMap)), 'cash_to_collect' => 0,
        'can_join' => ride_group_can_join($g, $ride, $state) && $n < $seats && !$isMember && empty($g['locked']),
        'locked' => !empty($g['locked']),
        'can_book' => ($g['kind'] === 'rider' && $state === 'open' && $n >= 2 && intval($g['creator_id']) === intval($uid)),
        'ride_id' => $ride ? intval($ride['id']) : null
    );
    $cash = 0;
    foreach ($people as $pp) { if (empty($pp['paid'])) $cash += $pp['share']; }
    $out['cash_to_collect'] = $cash;
    $out['i_paid'] = $isMember && isset($paidMap[intval($uid)]);
    $out['wallet_ok'] = false;   // may this rider pay his share from his Etel Pay wallet now?
    if ($isMember && $state === 'on_trip' && !$out['i_paid']) {
        require_once __DIR__ . '/ride_fare.php';
        $out['wallet_ok'] = rides_wallet_enabled($pdo, intval($uid));
    }
    /* Live map for the riders in the group: where the driver is now (only while he is coming or on the trip, and only if his phone
       reported in the last 10 minutes) and the pick-up stops in the order people joined. Members and the driver only. */
    if (($isMember || $forDriver) && ($state === 'driver_coming' || $state === 'on_trip')) {
        $drvId = $g['driver_id'] ? intval($g['driver_id']) : ($ride && $ride['driver_id'] ? intval($ride['driver_id']) : 0);
        if ($drvId) {
            $dp = $pdo->prepare("SELECT lat, lng, TIMESTAMPDIFF(SECOND, last_seen, NOW()) AS age FROM ride_drivers WHERE user_id=? LIMIT 1");
            $dp->execute(array($drvId));
            $pos = $dp->fetch(PDO::FETCH_ASSOC);
            if ($pos && $pos['lat'] && $pos['lng'] && intval($pos['age']) <= 600) {
                $out['driver_pos'] = array('lat' => floatval($pos['lat']), 'lng' => floatval($pos['lng']), 'age_s' => intval($pos['age']));
            }
        }
        $stops = array();
        foreach ($mem as $i => $m) {
            $stops[] = array('n' => $i + 1, 'me' => intval($m['user_id']) === intval($uid), 'lat' => floatval($m['pickup_lat']), 'lng' => floatval($m['pickup_lng']));
        }
        $out['stops'] = $stops;
        $drops = array();   // each rider's own drop-off, same numbers as the pick-up stops
        foreach ($mem as $i => $m) {
            $has = ($m['dropoff_lat'] !== null && $m['dropoff_lng'] !== null);
            $drops[] = array('n' => $i + 1, 'me' => intval($m['user_id']) === intval($uid),
                             'lat' => $has ? floatval($m['dropoff_lat']) : floatval($g['dropoff_lat']), 'lng' => $has ? floatval($m['dropoff_lng']) : floatval($g['dropoff_lng']));
        }
        $out['drops'] = $drops;
    }
    if ($g['driver_id']) {
        $d = $pdo->prepare("SELECT u.name, u.phone, d.vehicle_plate, d.vehicle_make, d.vehicle_color FROM users u LEFT JOIN ride_drivers d ON d.user_id = u.id WHERE u.id=? LIMIT 1");
        $d->execute(array(intval($g['driver_id'])));
        $dr = $d->fetch(PDO::FETCH_ASSOC);
        if ($dr) {
            $out['driver'] = array('name' => trim(strtok((string)$dr['name'], ' ')), 'plate' => $dr['vehicle_plate'],
                                   'vehicle' => trim($dr['vehicle_color'] . ' ' . $dr['vehicle_make']));
            if ($isMember && ride_group_is_live($state)) $out['driver']['phone'] = $dr['phone'];
        }
    } elseif ($ride && $ride['driver_id']) {
        $d = $pdo->prepare("SELECT u.name, u.phone, d.vehicle_plate, d.vehicle_make, d.vehicle_color FROM users u LEFT JOIN ride_drivers d ON d.user_id = u.id WHERE u.id=? LIMIT 1");
        $d->execute(array(intval($ride['driver_id'])));
        $dr = $d->fetch(PDO::FETCH_ASSOC);
        if ($dr) {
            $out['driver'] = array('name' => trim(strtok((string)$dr['name'], ' ')), 'plate' => $dr['vehicle_plate'],
                                   'vehicle' => trim($dr['vehicle_color'] . ' ' . $dr['vehicle_make']));
            if ($isMember && ride_group_is_live($state)) $out['driver']['phone'] = $dr['phone'];
        }
    }
    if (!empty($out['driver'])) {
        require_once __DIR__ . '/ride_group_rider.php';
        $st = ride_group_driver_stats($pdo, ride_group_driver_id($pdo, $g));
        if ($st) $out['driver'] = array_merge($out['driver'], $st);
    }
    if ($isMember || $state === 'done') {
        require_once __DIR__ . '/ride_group_rider.php';
        $out = array_merge($out, ride_group_rating_info($pdo, $g, $uid, $state));
    }
    return $out;
}

}
require_once __DIR__ . '/ride_group_safety.php';
