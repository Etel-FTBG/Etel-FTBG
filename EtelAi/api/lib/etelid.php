<?php
// ETEL AI - server calls to EtelID. ASCII only.
// Key: ETELID_KEY in secrets.php (a key of its own for app "etel-ai" in EtelID's wp-config.php).
require_once __DIR__ . '/core.php';

function etelai_etelid_call($route, $payload) {
    if (!defined('ETELID_KEY') || ETELID_KEY === '' || ETELID_KEY === 'CHANGE_ME') {
        error_log('[ETEL AI] ETELID_KEY is not set in secrets.php');
        return null;
    }
    $base = getenv('ETELAI_ETELID_API') ?: 'https://ethelmarket.com/EtelId/wp-json/etelid/v1/service';
    $ch = curl_init($base . '/' . $route);
    curl_setopt_array($ch, array(
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => json_encode($payload),
        CURLOPT_HTTPHEADER     => array('Content-Type: application/json', 'X-Etel-Service-Key: ' . ETELID_KEY),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 8,
        CURLOPT_CONNECTTIMEOUT => 5,
    ));
    $resp = curl_exec($ch);
    $err = curl_error($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    $d = is_string($resp) ? json_decode($resp, true) : null;
    if ($code !== 200 || !is_array($d) || empty($d['ok'])) {
        if ($code !== 404) { error_log('[ETEL AI] EtelID ' . $route . ' answered ' . $code . ' ' . $err . (isset($d['code']) ? ' ' . $d['code'] : '')); }
        return null;
    }
    return $d;
}

// Admin rights come from the role in EtelID at the company "etel-ai". No answer means no.
function etelai_role_is_admin($phone) {
    $d = etelai_etelid_call('check_role', array('company_slug' => 'etel-ai', 'phone' => (string) $phone));
    return $d !== null && isset($d['role_at']) && in_array(strtolower(trim($d['role_at'])), array('admin', 'owner', 'creator'), true);
}
