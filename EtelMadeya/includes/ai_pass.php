<?php
// The short pass from ETEL AI's server: member (Etel-ID), company, tool, random number, time, and a
// fingerprint of the details, signed with this app's own key. Accepted once, for 60 seconds.
// No key set = off (fail closed). Returns the claims, or null.
function madeyaAiPass($pdo, $company, $key, $tool, $pass, $args) {
    $parts = explode('.', (string) $pass);
    if (strlen($key) < 32 || stripos($key, 'CHANGE') !== false) return null;
    if (count($parts) !== 2 || !hash_equals(hash_hmac('sha256', $parts[0], $key), $parts[1])) return null;
    $c = json_decode((string) base64_decode(strtr($parts[0], '-_', '+/')), true);
    if (!is_array($c) || !isset($c['m'], $c['c'], $c['t'], $c['n'], $c['ts'], $c['h'])) return null;
    if ($c['c'] !== $company || $c['t'] !== $tool || abs(time() - (int) $c['ts']) > 60) return null;
    if (!hash_equals(hash('sha256', (string) $args), (string) $c['h'])) return null;
    if (!preg_match('/^[a-f0-9]{32}$/', (string) $c['n'])) return null;
    $pdo->exec('CREATE TABLE IF NOT EXISTS etel_ai_nonces (nonce CHAR(32) NOT NULL PRIMARY KEY, used_at DATETIME NOT NULL) ENGINE=InnoDB');
    $pdo->exec('DELETE FROM etel_ai_nonces WHERE used_at < DATE_SUB(NOW(), INTERVAL 10 MINUTE)');
    try {
        $pdo->prepare('INSERT INTO etel_ai_nonces (nonce, used_at) VALUES (?, NOW())')->execute(array($c['n']));
    } catch (PDOException $e) {
        return null;   // used already
    }
    return $c;
}
