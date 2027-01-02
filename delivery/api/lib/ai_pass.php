<?php
// ETEL AI - the short pass. ETEL AI's server signs one for every call, with this company's own key:
//   member (Etel-ID), company, tool, random number, time, and a fingerprint of the details.
// Accepted once, for 60 seconds. No key set here = the company is off (fail closed).
// Keys in api/.env: ETELAI_PASS_KEY_RIDE and ETELAI_PASS_KEY_DELIVERY (32 letters or more). ASCII only.

function etel_ai_pass_key($company) {
    $names = array('ride' => 'ETELAI_PASS_KEY_RIDE', 'delivery' => 'ETELAI_PASS_KEY_DELIVERY',
        'help' => 'ETELAI_PASS_KEY_DELIVERY');   // the Help desk is part of this server
    if (!isset($names[$company])) return '';
    $k = (string) etel_env($names[$company], 'CFG_' . $names[$company], '');
    return (strlen($k) >= 32 && stripos($k, 'CHANGE') === false) ? $k : '';
}

// Returns the claims, or ends the request.
function etel_ai_pass_check($pdo, $company, $tool, $pass, $args) {
    $key = etel_ai_pass_key($company);
    if ($key === '') fail('This service is not switched on for ETEL AI.', 403);
    $no = 'The request from ETEL AI was not accepted.';
    $parts = explode('.', (string) $pass);
    if (count($parts) !== 2 || !hash_equals(hash_hmac('sha256', $parts[0], $key), $parts[1])) fail($no, 401);
    $c = json_decode((string) base64_decode(strtr($parts[0], '-_', '+/')), true);
    if (!is_array($c) || !isset($c['m'], $c['c'], $c['t'], $c['n'], $c['ts'], $c['h'])) fail($no, 401);
    if ($c['c'] !== $company || $c['t'] !== $tool || abs(time() - (int) $c['ts']) > 60) fail($no, 401);
    if (!hash_equals(hash('sha256', (string) $args), (string) $c['h'])) fail($no, 401);
    if (!preg_match('/^[a-f0-9]{32}$/', (string) $c['n'])) fail($no, 401);
    $pdo->exec('CREATE TABLE IF NOT EXISTS etel_ai_nonces (nonce CHAR(32) NOT NULL PRIMARY KEY, used_at DATETIME NOT NULL) ENGINE=InnoDB');
    $pdo->exec('DELETE FROM etel_ai_nonces WHERE used_at < DATE_SUB(NOW(), INTERVAL 10 MINUTE)');
    try {
        $pdo->prepare('INSERT INTO etel_ai_nonces (nonce, used_at) VALUES (?, NOW())')->execute(array($c['n']));
    } catch (PDOException $e) {
        fail($no, 401);   // this pass was used already
    }
    return $c;
}
