<?php
// ============================================================
// ETEL TRACK - EtelID (server to server). Phase 2.
// Etel Track asks EtelID (on server A) to check an EtelID + password,
// the same way Delivery and Ride do. The password is never stored here.
//   config.php:  define('TRK_ETELID_KEY', '<this app's own key>');
//   EtelID wp-config.php: ETELID_SERVICE_KEYS has {"app":"track","key":"<same>","scopes":["authenticate","resolve"]}
// ============================================================

function trk_etelid_key() { return defined('TRK_ETELID_KEY') ? (string)TRK_ETELID_KEY : ''; }

function trk_etelid_enabled() { return strlen(trk_etelid_key()) >= 24; }

// The address comes from config only, never from the request (so nobody can aim the key at another server).
function trk_etelid_base() {
    $b = defined('TRK_ETELID_BASE') ? (string)TRK_ETELID_BASE : 'https://ethelmarket.com/EtelId/wp-json/etelid/v1/service/';
    return rtrim($b, '/') . '/';
}

// Returns array('status' => http code, 'json' => decoded answer or null), or null when EtelID cannot be reached.
function trk_etelid_call($route, $payload, $timeout) {
    if (!trk_etelid_enabled() || !preg_match('/^[a-z_]+$/', $route)) { return null; }
    $url = trk_etelid_base() . $route;
    $isLocal = (strpos($url, 'http://127.0.0.1') === 0 || strpos($url, 'http://localhost') === 0);
    if (strpos($url, 'https://') !== 0 && !$isLocal) { return null; }   // never send the key over plain http (except tests on this machine)
    $body = json_encode($payload);
    $head = array('Content-Type: application/json', 'X-Etel-Service-Key: ' . trk_etelid_key());
    if (function_exists('curl_init')) {
        $resp = false; $code = 0;
        for ($i = 0; $i < 2; $i++) {
            $ch = curl_init($url);
            curl_setopt_array($ch, array(CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body, CURLOPT_HTTPHEADER => $head,
                CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => $timeout, CURLOPT_FOLLOWLOCATION => false));
            $resp = curl_exec($ch);
            $errno = curl_errno($ch);
            $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            if ($resp !== false || !in_array($errno, array(6, 7), true)) { break; }   // retry once only if it could not connect
        }
        if ($resp === false) { return null; }
    } else {
        $ctx = stream_context_create(array('http' => array('method' => 'POST', 'header' => implode("\r\n", $head) . "\r\n",
            'content' => $body, 'timeout' => $timeout, 'ignore_errors' => true)));
        $resp = @file_get_contents($url, false, $ctx);
        if ($resp === false) { return null; }
        $code = 200;
        if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) { $code = (int)$m[1]; }
    }
    $j = json_decode($resp, true);
    return array('status' => $code, 'json' => is_array($j) ? $j : null);
}
