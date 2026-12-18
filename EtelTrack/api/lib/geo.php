<?php
// ============================================================
// ETEL TRACK - map maths: distance, geofence tests, trip stats
// ============================================================

// Distance in kilometres between two points (haversine).
function trk_hav($lat1, $lng1, $lat2, $lng2) {
    $r = 6371.0088;
    $p1 = deg2rad($lat1); $p2 = deg2rad($lat2);
    $dp = $p2 - $p1; $dl = deg2rad($lng2 - $lng1);
    $a = sin($dp / 2) * sin($dp / 2) + cos($p1) * cos($p2) * sin($dl / 2) * sin($dl / 2);
    return 2 * $r * asin(min(1, sqrt($a)));
}

function trk_bearing($lat1, $lng1, $lat2, $lng2) {
    $p1 = deg2rad($lat1); $p2 = deg2rad($lat2); $dl = deg2rad($lng2 - $lng1);
    $y = sin($dl) * cos($p2);
    $x = cos($p1) * sin($p2) - sin($p1) * cos($p2) * cos($dl);
    return (int)((rad2deg(atan2($y, $x)) + 360) % 360);
}

function trk_in_circle($lat, $lng, $g) {
    if (!isset($g['lat']) || !isset($g['lng']) || !isset($g['r'])) { return false; }
    return trk_hav($lat, $lng, (float)$g['lat'], (float)$g['lng']) * 1000 <= (float)$g['r'];
}

// Ray casting. Points are array(array(lat, lng), ...).
function trk_in_poly($lat, $lng, $pts) {
    $n = count($pts);
    if ($n < 3) { return false; }
    $in = false;
    for ($i = 0, $j = $n - 1; $i < $n; $j = $i++) {
        $yi = (float)$pts[$i][0]; $xi = (float)$pts[$i][1];
        $yj = (float)$pts[$j][0]; $xj = (float)$pts[$j][1];
        if ((($yi > $lat) != ($yj > $lat)) && ($lng < ($xj - $xi) * ($lat - $yi) / (($yj - $yi) ?: 1e-12) + $xi)) {
            $in = !$in;
        }
    }
    return $in;
}

function trk_inside($lat, $lng, $gf) {
    $d = json_decode($gf['data'], true);
    if (!is_array($d)) { return false; }
    if ($gf['shape'] === 'polygon') { return trk_in_poly($lat, $lng, isset($d['points']) ? $d['points'] : array()); }
    return trk_in_circle($lat, $lng, $d);
}

// Keep at most $max points, always keeping the first and the last.
function trk_downsample($pts, $max) {
    $n = count($pts);
    if ($n <= $max) { return $pts; }
    $out = array();
    $step = ($n - 1) / ($max - 1);
    for ($i = 0; $i < $max; $i++) { $out[] = $pts[(int)round($i * $step)]; }
    return $out;
}

// Trip numbers for a list of position rows (ordered by ts).
// Segments that imply more than 250 km/h are GPS jumps and are ignored.
function trk_trip_stats($rows, $stopSec = 300) {
    $dist = 0.0; $max = 0.0; $moveSec = 0; $stops = array();
    $n = count($rows);
    $stopStart = -1;
    for ($i = 0; $i < $n; $i++) {
        $r = $rows[$i];
        if ((float)$r['speed'] > $max) { $max = (float)$r['speed']; }
        if ($i > 0) {
            $p = $rows[$i - 1];
            $dt = (int)$r['ts'] - (int)$p['ts'];
            $km = trk_hav((float)$p['lat'], (float)$p['lng'], (float)$r['lat'], (float)$r['lng']);
            if ($dt > 0 && ($km / ($dt / 3600.0)) <= 250) {
                $dist += $km;
                if ((float)$r['speed'] >= 3 && $dt <= 600) { $moveSec += $dt; }
            }
        }
        $slow = ((float)$r['speed'] < 3);
        if ($slow && $stopStart < 0) { $stopStart = $i; }
        if ((!$slow || $i === $n - 1) && $stopStart >= 0) {
            $endIdx = $slow ? $i : $i - 1;
            $a = $rows[$stopStart]; $b = $rows[$endIdx];
            if ((int)$b['ts'] - (int)$a['ts'] >= $stopSec) {
                $stops[] = array('from' => (int)$a['ts'], 'to' => (int)$b['ts'],
                    'lat' => (float)$a['lat'], 'lng' => (float)$a['lng']);
            }
            $stopStart = -1;
        }
    }
    return array('distance_km' => round($dist, 2), 'max_speed' => round($max, 1),
        'moving_sec' => $moveSec, 'stops' => $stops, 'points' => $n);
}
