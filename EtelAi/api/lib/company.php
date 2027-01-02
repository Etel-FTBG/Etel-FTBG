<?php
// ETEL AI - one call to a company (Ride or Delivery). ASCII only.
// Every call carries a short pass signed with that company's own key: member (Etel-ID), company, tool,
// random number, time and a fingerprint of the details. No key in secrets.php = that company is off.
require_once __DIR__ . '/core.php';
require_once __DIR__ . '/prefs.php';

// Not secrets: secrets.php may override them.
if (!defined('GEBEYA_AI_URL')) define('GEBEYA_AI_URL', getenv('ETELAI_GEBEYA_URL') ?: 'https://ethelmarket.com/EtelGebeya/api/ai.php');
if (!defined('MADEYA_AI_URL')) define('MADEYA_AI_URL', getenv('ETELAI_MADEYA_URL') ?: 'https://ethelmarket.com/Etel-Madeya/api/ai.php');
if (!defined('PAY_AI_URL')) define('PAY_AI_URL', getenv('ETELAI_PAY_URL') ?: 'https://ethelmarket.com/Etel.Pay/wallet/api/ai.php');

function etelai_company_key($company) {
    $names = array('ride' => 'ETELAI_PASS_KEY_RIDE', 'delivery' => 'ETELAI_PASS_KEY_DELIVERY',
        'help' => 'ETELAI_PASS_KEY_DELIVERY', 'gebeya' => 'ETELAI_PASS_KEY_GEBEYA', 'madeya' => 'ETELAI_PASS_KEY_MADEYA',
        'pay' => 'ETELAI_PASS_KEY_PAY');
    if (!isset($names[$company])) return '';
    $k = defined($names[$company]) ? (string) constant($names[$company]) : (string) getenv($names[$company]);
    return (strlen($k) >= 32 && stripos($k, 'CHANGE') === false) ? $k : '';
}

function etelai_pass($company, $tool, $etelId, $args) {
    $claims = array('m' => $etelId, 'c' => $company, 't' => $tool, 'n' => bin2hex(random_bytes(16)),
        'ts' => time(), 'h' => hash('sha256', $args));
    $part = rtrim(strtr(base64_encode(json_encode($claims)), '+/', '-_'), '=');
    return $part . '.' . hash_hmac('sha256', $part, etelai_company_key($company));
}

// Where each company answers, and its name for the person.
function etelai_company_url($company) {
    if ($company === 'gebeya') return GEBEYA_AI_URL;
    if ($company === 'madeya') return MADEYA_AI_URL;
    if ($company === 'pay') return PAY_AI_URL;
    return DELIVERY_API_BASE . '?action=agent_call';
}
function etelai_company_name($company) {
    $n = array('ride' => 'ETEL Ride', 'delivery' => 'ETEL Delivery', 'help' => 'Etel Help', 'gebeya' => 'EtelGebeya', 'madeya' => 'Etel-Madeya', 'pay' => 'ETEL Pay');
    return isset($n[$company]) ? $n[$company] : 'the app';
}

// array('ok' => true, 'data' => ...) or array('ok' => false, 'error' => words, 'unknown' => no clear answer came).
function etelai_company($company, $tool, $member, $args) {
    if (etelai_company_key($company) === '' || !$member) {
        return array('ok' => false, 'error' => 'This service is not switched on yet.', 'unknown' => false);
    }
    // The member's own switch, checked for every call: the chat, the cards and the home screen.
    if (!etelai_may($member, $company)) {
        return array('ok' => false, 'error' => 'You turned ' . etelai_company_name($company) . ' off in Privacy and memory.', 'unknown' => false);
    }
    $raw = json_encode((object) $args);
    $ch = curl_init(etelai_company_url($company));
    curl_setopt_array($ch, array(
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => json_encode(array('action' => 'agent_call', 'company' => $company, 'tool' => $tool,
            'pass' => etelai_pass($company, $tool, $member['etel_id'], $raw), 'args' => $raw)),
        CURLOPT_HTTPHEADER     => array('Content-Type: application/json'),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 20,
        CURLOPT_CONNECTTIMEOUT => 5,
    ));
    $resp = curl_exec($ch);
    $err = curl_error($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    $d = is_string($resp) ? json_decode($resp, true) : null;
    if (is_array($d) && !empty($d['success'])) {
        return array('ok' => true, 'data' => isset($d['data']) ? $d['data'] : array());
    }
    // A clear "no" from the company has its own words. Anything else means we do not know what happened.
    if (is_array($d) && isset($d['success']) && !empty($d['message']) && $code < 500) {
        return array('ok' => false, 'error' => (string) $d['message'], 'unknown' => false);
    }
    error_log('[ETEL AI] ' . $company . '/' . $tool . ' gave no clear answer: HTTP ' . $code . ' ' . $err);
    return array('ok' => false, 'error' => 'Could not reach ' . etelai_company_name($company) . '. Please check in that app.', 'unknown' => true);
}
