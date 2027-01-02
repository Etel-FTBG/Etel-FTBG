<?php
// ETEL AI - place names to map points (moved from controllers/AgentController.php). ASCII only.

// The road distance in km from Google, the same the Ride app's map uses. 0 = Google gave none.
if (!function_exists('etel_ai_road_km')) {
    function etel_ai_road_km($plat, $plng, $dlat, $dlng) {
        $key = etel_env('GOOGLE_MAPS_API_KEY', 'CFG_MAPS_KEY', '');
        if (!$key) return 0;
        $url = 'https://maps.googleapis.com/maps/api/directions/json?' . http_build_query(array(
            'origin' => $plat . ',' . $plng, 'destination' => $dlat . ',' . $dlng, 'mode' => 'driving', 'key' => $key));
        $raw = @file_get_contents($url, false, stream_context_create(array('http' => array('timeout' => 6))));
        $d = $raw ? json_decode($raw, true) : null;
        if (!isset($d['routes'][0]['legs'][0]['distance']['value'])) {
            error_log('[ETEL AI] no road distance from Google: ' . (isset($d['status']) ? $d['status'] : 'no answer'));
            return 0;
        }
        return round($d['routes'][0]['legs'][0]['distance']['value'] / 1000, 2);
    }
}

// Service area for a place name: a result outside this box is not used.
define('AGENT_AREA_MIN_LAT', 6.85);
define('AGENT_AREA_MAX_LAT', 7.35);
define('AGENT_AREA_MIN_LNG', 38.25);
define('AGENT_AREA_MAX_LNG', 38.85);

// Normalizes a free-text query into a stable cache key: lowercased,
// collapsed whitespace. Deliberately simple - the goal is to catch
// repeat lookups of the same popular destination ("Haile Resort" vs
// "haile resort  "), not to be a fuzzy matcher.
function agent_geocode_cache_key($query) {
    return strtolower(trim(preg_replace('/\s+/', ' ', $query)));
}

define('AGENT_GEOCODE_REDIS_PREFIX', 'etel:geocode:');
define('AGENT_GEOCODE_REDIS_TTL', 60 * 60 * 24 * 30); // 30 days - geocoded addresses don't move

// Lazily connects to Redis (if the extension is loaded and a server is
// reachable) and reuses that connection for the rest of the request.
// Returns null on any failure - Redis is a speed optimization on top of
// the MySQL geocode_cache below, never a hard dependency, since it may
// not be enabled on every hosting plan this app runs on.
function agent_redis() {
    static $redis = null;
    static $tried = false;
    if ($tried) return $redis;
    $tried = true;
    if (!class_exists('Redis')) return null;
    // Many cPanel/CloudLinux Redis add-ons (this one included) only expose
    // a Unix socket, not a TCP loopback port - a bare host:port connect
    // silently fails and every request falls back to MySQL, forever. If a
    // socket path is configured, prefer it; only fall back to host:port
    // when it isn't set.
    $socket = etel_env('REDIS_SOCKET', 'CFG_REDIS_SOCKET', '');
    $host = etel_env('REDIS_HOST', 'CFG_REDIS_HOST', '127.0.0.1');
    $port = (int) etel_env('REDIS_PORT', 'CFG_REDIS_PORT', 6379);
    try {
        $r = new Redis();
        // Persistent connection - reused across requests on the same
        // PHP-FPM worker instead of a fresh TCP handshake every time.
        $connected = $socket !== ''
            ? $r->pconnect($socket, 0, 1.0)
            : $r->pconnect($host, $port, 1.0);
        if ($connected) $redis = $r;
    } catch (Exception $e) {
        $redis = null;
    }
    return $redis;
}

function agent_geocode_place($query) {
    $cacheKey = agent_geocode_cache_key($query);
    $redis = agent_redis();

    // Redis first - sub-millisecond lookup for the popular handful of
    // destinations that make up most repeat queries. Falls through to
    // the MySQL cache (and then a live lookup) on any miss or failure.
    if ($redis) {
        try {
            $hit = $redis->get(AGENT_GEOCODE_REDIS_PREFIX . $cacheKey);
            if ($hit !== false) {
                $decoded = json_decode($hit, true);
                if (is_array($decoded) && isset($decoded['lat'], $decoded['lng'])) {
                    return array(
                        'lat'               => (float) $decoded['lat'],
                        'lng'               => (float) $decoded['lng'],
                        'formatted_address' => isset($decoded['formatted_address']) ? $decoded['formatted_address'] : $query,
                    );
                }
            }
        } catch (Exception $e) {
            // Redis hiccup - fall through below.
        }
    }

    // Check the MySQL cache next - avoids a real, billable Google API
    // call for a destination that's already been resolved before (flagged
    // by an audit as unnecessary latency + billing cost for repeated
    // queries against the same handful of popular destinations).
    try {
        $pdo = db();
        $stmt = $pdo->prepare('SELECT lat, lng, formatted_address FROM geocode_cache WHERE query_norm = ? LIMIT 1');
        $stmt->execute(array($cacheKey));
        $cached = $stmt->fetch(PDO::FETCH_ASSOC);
        if ($cached) {
            $result = array(
                'lat'               => (float) $cached['lat'],
                'lng'               => (float) $cached['lng'],
                'formatted_address' => $cached['formatted_address'] !== null ? $cached['formatted_address'] : $query,
            );
            // Backfill Redis so the next lookup for this destination
            // skips MySQL entirely.
            if ($redis) {
                try { $redis->setex(AGENT_GEOCODE_REDIS_PREFIX . $cacheKey, AGENT_GEOCODE_REDIS_TTL, json_encode($result)); } catch (Exception $e) {}
            }
            return $result;
        }
    } catch (Exception $e) {
        // Cache table missing or unreachable - fall through to a live
        // lookup rather than failing the whole request over a cache miss.
    }

    $mapsKey = etel_env('GOOGLE_MAPS_API_KEY', 'CFG_MAPS_KEY', '');
    if (!$mapsKey) return array('error' => 'Place lookup is not configured on this server yet.');

    // Hawassa city center - biases results here (bounds param below) and
    // is also the center of the hard area check after the response comes
    // back, so a same-named place far outside the service area doesn't
    // silently get treated as a real match.
    $bias = '7.0504,38.4955';
    $url = 'https://maps.googleapis.com/maps/api/geocode/json'
         . '?address=' . rawurlencode($query . ', Hawassa, Ethiopia')
         . '&location=' . rawurlencode($bias)
         . '&radius=30000'
         . '&bounds=' . AGENT_AREA_MIN_LAT . ',' . AGENT_AREA_MIN_LNG . '|' . AGENT_AREA_MAX_LAT . ',' . AGENT_AREA_MAX_LNG
         . '&region=et'
         . '&key=' . rawurlencode($mapsKey);

    // cURL over file_get_contents for cross-service HTTP calls on this
    // host - file_get_contents has measured unreliable/high-latency
    // behavior here (see etel-group-ops skill).
    $resp = false;
    $ch = curl_init($url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_TIMEOUT, 15);
    curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 5);
    $resp = curl_exec($ch);
    $curlErr = curl_error($ch);
    curl_close($ch);
    if ($resp === false) {
        return array('error' => 'Could not reach the place lookup service.' . ($curlErr ? ' (' . $curlErr . ')' : ''));
    }

    $decoded = json_decode($resp, true);
    $status = isset($decoded['status']) ? $decoded['status'] : 'UNKNOWN_ERROR';
    if ($status !== 'OK' || empty($decoded['results'][0])) {
        if ($status === 'ZERO_RESULTS') return array('error' => 'Could not find "' . $query . '" near Hawassa. Try a more specific name.');
        if ($status === 'REQUEST_DENIED') return array('error' => 'Place lookup is not enabled on this server\'s Google Maps key yet (Geocoding API).');
        return array('error' => 'Place lookup failed (' . $status . ').');
    }
    $top = $decoded['results'][0];
    $lat = $top['geometry']['location']['lat'];
    $lng = $top['geometry']['location']['lng'];

    // Hard area check - bounds/location above only bias Google's search,
    // they don't guarantee the top result is actually inside them. This
    // rejects anything genuinely outside the Hawassa-Shashemene service
    // area even if Google was confident about the match.
    if ($lat < AGENT_AREA_MIN_LAT || $lat > AGENT_AREA_MAX_LAT || $lng < AGENT_AREA_MIN_LNG || $lng > AGENT_AREA_MAX_LNG) {
        return array('error' => '"' . $query . '" appears to be outside our service area (Hawassa to Shashemene). Please give a location within that area.');
    }

    $result = array(
        'lat'               => $lat,
        'lng'               => $lng,
        'formatted_address' => isset($top['formatted_address']) ? $top['formatted_address'] : $query,
    );

    // Write-through to both caches. Best-effort in each case: a failed
    // write (e.g. race with another request caching the same key) should
    // never break the actual geocoding result being returned to the caller.
    try {
        $pdo = db();
        $stmt = $pdo->prepare(
            'INSERT INTO geocode_cache (query_norm, lat, lng, formatted_address) VALUES (?, ?, ?, ?) '
            . 'ON DUPLICATE KEY UPDATE lat = VALUES(lat), lng = VALUES(lng), formatted_address = VALUES(formatted_address)'
        );
        $stmt->execute(array($cacheKey, $result['lat'], $result['lng'], $result['formatted_address']));
    } catch (Exception $e) {
        // Non-fatal - see note above.
    }
    if ($redis) {
        try { $redis->setex(AGENT_GEOCODE_REDIS_PREFIX . $cacheKey, AGENT_GEOCODE_REDIS_TTL, json_encode($result)); } catch (Exception $e) {}
    }

    return $result;
}
