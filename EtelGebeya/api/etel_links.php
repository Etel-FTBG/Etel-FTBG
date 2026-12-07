<?php
// ============================================================
//  ETEL GEBEYA -- "Etel systems" status rows for Diagnostics
//  Fixed list of public addresses only. No keys, no passwords,
//  nothing is sent. The answer is only up / slow / down.
// ============================================================

function eg_links_list(): array {
    return [
        ['Delivery and Ride', 'https://ethelmarket.com/delivery/api/health.php', 'json'],
        ['EtelID',            'https://id.etel.et/',                 'http'],
        ['EtelPay',           'https://pay.etel.et/',                'http'],
        ['EtelMadeya',        'https://gas.etel.et/',                'http'],
        ['Etel Group site',   'https://www.etel.et/',                'http'],
    ];
}

// Turn one answer (HTTP code + body) into a Diagnostics row. Pure, so it can be tested.
function eg_links_row(string $name, string $mode, int $code, string $body, int $ms): array {
    if ($code === 0) return ['name' => $name, 'status' => 'warn', 'msg' => 'No answer (timeout or unreachable)'];
    if ($mode === 'json') {
        $j = json_decode($body, true);
        $st = is_array($j) && isset($j['status']) ? (string)$j['status'] : '';
        if ($code === 200 && $st === 'ok') return ['name' => $name, 'status' => $ms > 2500 ? 'warn' : 'pass', 'msg' => 'Healthy (' . $ms . ' ms)'];
        return ['name' => $name, 'status' => 'fail', 'msg' => 'Reports ' . ($st !== '' ? preg_replace('/[^a-z]/', '', strtolower($st)) : 'HTTP ' . $code)];
    }
    if ($code >= 200 && $code < 400) return ['name' => $name, 'status' => $ms > 2500 ? 'warn' : 'pass', 'msg' => 'Up (HTTP ' . $code . ', ' . $ms . ' ms)'];
    return ['name' => $name, 'status' => 'fail', 'msg' => 'HTTP ' . $code];
}

function eg_links_checks(): array {
    $list = eg_links_list(); $rows = [];
    if (!function_exists('curl_multi_init')) {
        foreach ($list as $l) $rows[] = ['name' => $l[0], 'status' => 'info', 'msg' => 'Check not available on this server'];
        return $rows;
    }
    $mh = curl_multi_init(); $hs = []; $t0 = microtime(true);
    foreach ($list as $i => $l) {
        $ch = curl_init($l[1]);
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 4, CURLOPT_CONNECTTIMEOUT => 3,
            CURLOPT_FOLLOWLOCATION => false, CURLOPT_MAXFILESIZE => 65536, CURLOPT_USERAGENT => 'EtelGebeya-status/1']);
        if ($l[2] === 'http') curl_setopt($ch, CURLOPT_NOBODY, true);
        curl_multi_add_handle($mh, $ch); $hs[$i] = $ch;
    }
    do { $st = curl_multi_exec($mh, $run); if ($run) curl_multi_select($mh, 0.5); } while ($run && $st === CURLM_OK && (microtime(true) - $t0) < 6);
    $ms = (int)round((microtime(true) - $t0) * 1000);
    foreach ($list as $i => $l) {
        $ch = $hs[$i];
        $body = (string)curl_multi_getcontent($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $t = (int)round(((float)curl_getinfo($ch, CURLINFO_TOTAL_TIME)) * 1000); if ($t <= 0) $t = $ms;
        $rows[] = eg_links_row($l[0], $l[2], $code, $body, $t);
        curl_multi_remove_handle($mh, $ch); curl_close($ch);
    }
    curl_multi_close($mh);
    return $rows;
}
