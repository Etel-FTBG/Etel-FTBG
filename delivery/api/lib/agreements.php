<?php
// Digital agreements: what each person may sign, the filled-in text, and saving a signature.
// A role is shown only after the owner switches it on (Admin > Agreements). The exact text signed is stored with the signature. ASCII only.
if (!function_exists('agr_roles')) {

require_once __DIR__ . '/agreement_text.php';
require_once __DIR__ . '/ride_commission.php';
require_once __DIR__ . '/ride_debt.php';
require_once __DIR__ . '/delivery_fees.php';
require_once __DIR__ . '/package_orders.php';

function agr_roles() {
    return array('rider' => 'Rider (passenger)', 'customer' => 'Customer (delivery and packages)', 'driver' => 'Driver',
        'courier' => 'Courier', 'service_giver' => 'Service Giver (shop)', 'agent' => 'Field Agent');
}

function agr_ensure($pdo) {
    static $done = false;
    if ($done) return;
    $done = true;
    $sql = (string) @file_get_contents(__DIR__ . '/../migrations/125_agreements.sql');
    foreach (explode(';', preg_replace('/^--.*$/m', '', $sql)) as $q) { if (trim($q) !== '') $pdo->exec($q); }
}

function agr_value_defaults() {
    return array('notice_days' => 7, 'settle_days' => 14, 'change_days' => 15, 'cash_hours' => 24,
        'payout_schedule' => 'weekly or on request', 'shop_commission' => '');
}

function agr_settings($pdo) {
    agr_ensure($pdo);
    $out = array();
    foreach ($pdo->query('SELECT setting_key, setting_value FROM agreement_settings')->fetchAll(PDO::FETCH_ASSOC) as $r) $out[$r['setting_key']] = $r['setting_value'];
    return $out;
}

function agr_set($pdo, $key, $value) {
    $pdo->prepare('INSERT INTO agreement_settings (setting_key, setting_value, updated_at) VALUES (?, ?, NOW()) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = VALUES(updated_at)')
        ->execute(array($key, (string) $value));
}

/* The owner's values plus the rates the system really uses today. */
function agr_values($pdo, $set) {
    $v = agr_value_defaults();
    foreach ($v as $k => $d) if (isset($set[$k]) && $set[$k] !== '') $v[$k] = $set[$k];
    $plan = rides_commission_plan($pdo);
    $pc = function ($r) { return rtrim(rtrim(number_format($r * 100, 2, '.', ''), '0'), '.') . '%'; };
    $v['commission'] = 'The platform fee is ' . $pc($plan['standard_rate']) . ' of each completed fare.';
    if (!empty($plan['holiday_on'])) $v['commission'] .= ' Launch rates for new drivers: ' . $pc($plan['phase1_rate']) . ' for ' . intval($plan['phase1_days']) . ' days, then ' . $pc($plan['phase2_rate']) . ' for ' . intval($plan['phase2_days']) . ' days.';
    $debt = etel_ride_debt_limit($pdo);
    $v['debt_rule'] = $debt > 0 ? "When the amount owed to ETEL passes ETB $debt, the Driver cannot take new cash trips until topping up." : 'ETEL may set a limit on the amount a Driver can owe, shown in the Driver app.';
    $c = etel_dfee_defaults();
    $company = floatval($c['company_pct']);
    try { $s = $pdo->prepare("SELECT rule_value FROM pricing_rules WHERE rule_key = 'dfee_company_pct'"); $s->execute(); $x = $s->fetchColumn(); if ($x !== false && is_numeric($x)) $company = max(0, min(100, floatval($x))); } catch (Exception $e) {}
    $v['company_pct'] = $company + 0;
    $v['courier_pct'] = (100 - $company) + 0;
    $v['late_cancel_fee'] = floatval(etel_package_setting($pdo, 'late_cancel_fee')) + 0;
    $fees = array('courier' => 50, 'driver' => 50, 'shop' => 150);
    try {
        foreach ($pdo->query("SELECT setting_key, setting_value FROM fa_settings WHERE setting_key LIKE 'partner_fee_%'")->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $k = str_replace(array('partner_fee_', '_etb'), '', $r['setting_key']);
            if (isset($fees[$k])) $fees[$k] = floatval($r['setting_value']) + 0;
        }
    } catch (Exception $e) {}
    foreach ($fees as $k => $f) $v['fee_' . $k] = $f;
    return $v;
}

function agr_enabled($set, $key) { return !empty($set['on_' . $key]); }

/* array(key, title, text, version) with the live values filled in. */
function agr_document($pdo, $key, $set = null) {
    $roles = agr_roles();
    if (!isset($roles[$key])) return null;
    if ($set === null) $set = agr_settings($pdo);
    $text = (isset($set['text_' . $key]) && trim($set['text_' . $key]) !== '') ? $set['text_' . $key] : agr_builtin_text($key);
    foreach (agr_values($pdo, $set) as $k => $val) {
        if ($k === 'shop_commission' && $val === '') continue;
        $text = str_replace('{' . $k . '}', (string) $val, $text);
    }
    $name = preg_replace('/ \(.*\)$/', '', $roles[$key]);
    $title = strtoupper($name) . ' AGREEMENT';
    return array('key' => $key, 'title' => $title, 'name' => $name, 'text' => $text, 'version' => substr(hash('sha256', $key . "\n" . $text), 0, 12));
}

/* The agreement keys this account can sign (switched on or not). */
function agr_keys_for_user($pdo, $u) {
    $map = array('customer' => array('rider', 'customer'), 'driver' => array('driver'), 'courier' => array('courier'), 'service_giver' => array('service_giver'));
    $role = isset($u['role']) ? (string) $u['role'] : '';
    $keys = isset($map[$role]) ? $map[$role] : array();
    /* A shop, driver or courier profile counts too: the account's main role can be another one (an admin who owns a shop). */
    foreach (array('service_giver' => 'service_givers', 'driver' => 'ride_drivers', 'courier' => 'couriers') as $k => $table) {
        if (in_array($k, $keys, true)) continue;
        try { $s = $pdo->prepare("SELECT 1 FROM $table WHERE user_id = ? LIMIT 1"); $s->execute(array(intval($u['id']))); if ($s->fetchColumn()) $keys[] = $k; } catch (Exception $e) {}
    }
    try { $s = $pdo->prepare('SELECT 1 FROM fa_agents WHERE user_id = ? LIMIT 1'); $s->execute(array(intval($u['id']))); if ($s->fetchColumn()) $keys[] = 'agent'; } catch (Exception $e) {}
    return $keys;
}

/* What this person sees: each switched-on agreement and whether the current text is signed. */
function agr_mine($pdo, $u) {
    $set = agr_settings($pdo);
    $out = array();
    foreach (agr_keys_for_user($pdo, $u) as $k) {
        $s = $pdo->prepare('SELECT id, version, signed_at FROM agreement_signatures WHERE user_id = ? AND role_key = ? ORDER BY id DESC LIMIT 1');
        $s->execute(array(intval($u['id']), $k));
        $last = $s->fetch(PDO::FETCH_ASSOC);
        $on = agr_enabled($set, $k);
        if (!$on && !$last) continue;
        $d = agr_document($pdo, $k, $set);
        $out[] = array('key' => $k, 'title' => $d['title'], 'open' => $on, 'signed' => (bool) $last && (!$on || $last['version'] === $d['version']),
            'signature_id' => $last ? intval($last['id']) : 0, 'signed_at' => $last ? $last['signed_at'] : '');
    }
    return $out;
}

/* A drawn signature: a small PNG data address. '' when fine, else the reason. */
function agr_signature_error($sig) {
    if (!is_string($sig) || strpos($sig, 'data:image/png;base64,') !== 0) return 'Draw your signature.';
    if (strlen($sig) > 200000) return 'The signature picture is too large. Clear it and sign again.';
    $bin = base64_decode(substr($sig, 22), true);
    if ($bin === false || substr($bin, 0, 8) !== "\x89PNG\r\n\x1a\n") return 'Draw your signature.';
    return '';
}

/* array(ok, message, id). $in: key, version, full_name, id_number, address, business_name, trade_license, signature, agree. */
function agr_sign($pdo, $u, $in, $ip, $agent) {
    $no = function ($m, $code = 422) { return array('ok' => false, 'message' => $m, 'code' => $code); };
    $key = isset($in['key']) ? (string) $in['key'] : '';
    $set = agr_settings($pdo);
    if (!in_array($key, agr_keys_for_user($pdo, $u), true)) return $no('This agreement is not for your account.', 403);
    if (!agr_enabled($set, $key)) return $no('This agreement is not open for signing yet.', 403);
    $doc = agr_document($pdo, $key, $set);
    if (!isset($in['version']) || (string) $in['version'] !== $doc['version']) return $no('The text changed. Open the agreement again and read it.', 409);
    $f = array();
    foreach (array('full_name' => 120, 'id_number' => 40, 'address' => 200, 'business_name' => 120, 'trade_license' => 60) as $k => $max) {
        $val = trim(preg_replace('/\s+/', ' ', strip_tags(isset($in[$k]) && is_string($in[$k]) ? $in[$k] : '')));
        if (function_exists('mb_substr')) $val = mb_substr($val, 0, $max, 'UTF-8'); else $val = substr($val, 0, $max);
        $f[$k] = $val;
    }
    if (strlen($f['full_name']) < 3) return $no('Write your full name.');
    if (strlen($f['id_number']) < 4) return $no('Write your ID number.');
    if (strlen($f['address']) < 3) return $no('Write your address.');
    if ($key === 'service_giver' && (strlen($f['business_name']) < 2 || strlen($f['trade_license']) < 3)) return $no('Write your business name and trade license number.');
    if (empty($in['agree'])) return $no('Tick the box to say you agree.');
    $sig = isset($in['signature']) ? $in['signature'] : '';
    $err = agr_signature_error($sig);
    if ($err !== '') return $no($err);
    $s = $pdo->prepare('SELECT phone FROM users WHERE id = ?');
    $s->execute(array(intval($u['id'])));
    $f['phone'] = (string) $s->fetchColumn();   // from the account, never from the form
    $s = $pdo->prepare('SELECT id FROM agreement_signatures WHERE user_id = ? AND role_key = ? AND version = ?');
    $s->execute(array(intval($u['id']), $key, $doc['version']));
    $have = $s->fetchColumn();
    if ($have) return array('ok' => true, 'id' => intval($have));
    $at = date('Y-m-d H:i:s');
    $json = json_encode($f);
    $hash = hash('sha256', $doc['text'] . "\n" . $json . "\n" . $sig . "\n" . $at);
    $pdo->prepare('INSERT INTO agreement_signatures (user_id, role_key, version, body, fields, signature, signed_at, ip, user_agent, doc_hash) VALUES (?,?,?,?,?,?,?,?,?,?)')
        ->execute(array(intval($u['id']), $key, $doc['version'], $doc['text'], $json, $sig, $at, substr((string) $ip, 0, 45), substr((string) $agent, 0, 255), $hash));
    return array('ok' => true, 'id' => intval($pdo->lastInsertId()));
}

/* One signed copy. $userId 0 = any owner (admin). */
function agr_copy($pdo, $id, $userId) {
    agr_ensure($pdo);
    $s = $pdo->prepare('SELECT * FROM agreement_signatures WHERE id = ?' . ($userId ? ' AND user_id = ' . intval($userId) : ''));
    $s->execute(array(intval($id)));
    $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) return null;
    $roles = agr_roles();
    $name = isset($roles[$r['role_key']]) ? preg_replace('/ \(.*\)$/', '', $roles[$r['role_key']]) : $r['role_key'];
    return array('id' => intval($r['id']), 'key' => $r['role_key'], 'name' => $name, 'title' => strtoupper($name) . ' AGREEMENT', 'text' => $r['body'],
        'version' => $r['version'], 'fields' => json_decode($r['fields'], true), 'signature' => $r['signature'], 'signed_at' => $r['signed_at'], 'doc_hash' => $r['doc_hash']);
}

/* Save the owner's switches, values and texts. '' when saved, else the reason. */
function agr_admin_save($pdo, $in) {
    $set = agr_settings($pdo);
    $new = array();
    $values = isset($in['values']) && is_array($in['values']) ? $in['values'] : array();
    foreach (array('notice_days' => array(0, 90), 'settle_days' => array(1, 90), 'change_days' => array(1, 90), 'cash_hours' => array(1, 168)) as $k => $r) {
        if (!isset($values[$k])) continue;
        if (!is_numeric($values[$k]) || $values[$k] < $r[0] || $values[$k] > $r[1]) return 'Check the number: ' . str_replace('_', ' ', $k) . '.';
        $new[$k] = (string) intval($values[$k]);
    }
    if (isset($values['payout_schedule'])) $new['payout_schedule'] = substr(trim(strip_tags((string) $values['payout_schedule'])), 0, 80);
    if (isset($values['shop_commission'])) {
        $c = trim((string) $values['shop_commission']);
        if ($c !== '' && (!is_numeric($c) || $c < 0 || $c > 50)) return 'Shop commission must be a number from 0 to 50.';
        $new['shop_commission'] = $c;
    }
    foreach (agr_roles() as $k => $label) {
        if (isset($in['texts'][$k])) {
            $t = trim(str_replace(array("\r\n", "\r"), "\n", strip_tags((string) $in['texts'][$k])));
            if ($t === trim(agr_builtin_text($k))) $t = '';
            if ($t !== '' && strlen($t) < 200) return 'The text for ' . $label . ' is too short.';
            if (strlen($t) > 40000) return 'The text for ' . $label . ' is too long.';
            $new['text_' . $k] = $t;
        }
        if (isset($in['on'][$k])) $new['on_' . $k] = !empty($in['on'][$k]) ? '1' : '';
    }
    $after = array_merge($set, $new);
    if (!empty($after['on_service_giver']) && (!isset($after['shop_commission']) || $after['shop_commission'] === '')) return 'Write the shop commission before you open the Service Giver agreement.';
    foreach ($new as $k => $v) agr_set($pdo, $k, $v);
    return '';
}

}
