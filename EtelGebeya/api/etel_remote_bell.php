<?php
// ============================================================
//  ETEL GEBEYA -- Shared bell: counts from the other Etel systems.
//  Super Admin only. Server to server, with the shared service key in a header
//  (never in the address). Counts only. A system that does not answer adds nothing.
//  Result is kept 60 seconds so the bell never waits on another server.
//  Plain ASCII.
// ============================================================

/** prefix, name, service address, page to open */
function eg_remote_systems(): array {
    $d = getenv('EG_DELIVERY_API') ?: 'https://ethelmarket.com/delivery/api/api.php';
    return array(
        array('ride', 'Delivery and Ride', $d . '?action=service_attention', 'https://ride.etel.et/admin'),
    );
}

/** Pure: one system's answer rows -> bell items. Unknown or bad rows are dropped. */
function eg_remote_to_items(string $prefix, string $name, string $link, $rows): array {
    $out = array();
    if (!is_array($rows)) return $out;
    foreach ($rows as $r) {
        if (!is_array($r) || !isset($r['key'], $r['label'], $r['count'])) continue;
        $n = (int) $r['count']; if ($n <= 0) continue;
        $key = $prefix . '_' . preg_replace('/[^a-z0-9_]/', '', strtolower((string) $r['key']));
        $label = preg_replace('/[^A-Za-z0-9 .,()+-]/', '', (string) $r['label']);
        $out[] = array('key' => $key, 'level' => (($r['tone'] ?? '') === 'red') ? 'critical' : 'normal', 'count' => $n,
            'page' => 'home', 'url' => $link, 'text' => $name . ': ' . $n . ' ' . strtolower(substr($label, 0, 1)) . substr($label, 1),
            'unread' => true);
    }
    return $out;
}

/** The live call. Returns the decoded rows or null. Header only, no redirects, 3 second limit. */
function eg_remote_fetch(string $url, string $key): ?array {
    if ($key === '' || $key === 'CHANGE_ME' || !function_exists('curl_init')) return null;
    $ch = curl_init($url);
    curl_setopt_array($ch, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 3, CURLOPT_CONNECTTIMEOUT => 2,
        CURLOPT_FOLLOWLOCATION => false, CURLOPT_MAXFILESIZE => 65536,
        CURLOPT_HTTPHEADER => array('X-Etel-Service-Key: ' . $key, 'X-Etel-App: EtelGebeya/1.0', 'Accept: application/json')));
    $body = curl_exec($ch); $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
    if ($code !== 200 || !is_string($body)) return null;
    $j = json_decode($body, true);
    $data = is_array($j) ? ($j['data'] ?? $j) : null;
    return is_array($data) && isset($data['items']) && is_array($data['items']) ? $data['items'] : null;
}

/** All other systems' items. $fetch(url) -> rows|null lets tests run without a network. */
function eg_remote_items(?callable $fetch = null, ?string $cacheFile = null, int $ttl = 60): array {
    $cacheFile = $cacheFile ?? (sys_get_temp_dir() . '/eg_remote_bell_' . md5(__DIR__) . '.json');
    if ($ttl > 0 && is_file($cacheFile) && (time() - (int) @filemtime($cacheFile)) < $ttl) {
        $c = json_decode((string) @file_get_contents($cacheFile), true);
        if (is_array($c)) return $c;
    }
    $key = $_ENV['ETELID_SERVICE_KEY'] ?? (getenv('ETELID_SERVICE_KEY') ?: '');
    $fetch = $fetch ?? function ($url) use ($key) { return eg_remote_fetch($url, (string) $key); };
    $all = array();
    foreach (eg_remote_systems() as $s) { $all = array_merge($all, eg_remote_to_items($s[0], $s[1], $s[3], $fetch($s[2]))); }
    if ($ttl > 0) @file_put_contents($cacheFile, json_encode($all), LOCK_EX);
    return $all;
}
