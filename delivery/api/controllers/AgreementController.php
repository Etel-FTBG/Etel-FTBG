<?php
// Digital agreements.
//   agreement_mine        {}                        signed in   -> the agreements for this account and their state
//   agreement_get         { key }                   signed in   -> the current text to read and sign
//   agreement_sign        { key, version, ... }     signed in   -> saves the signature
//   agreement_copy        { id }                    signed in   -> your own signed copy
//   admin_agreement_get   {}                        owner admin -> switches, values, texts, signed list
//   admin_agreement_save  { on, values, texts }     owner admin
//   admin_agreement_copy  { id }                    owner admin -> any signed copy
// ASCII only.
require_once __DIR__ . '/../lib/agreements.php';

$pdo = db();
try {
    switch ($action) {
    case 'agreement_mine': {
        $u = require_auth($pdo);
        ok(array('agreements' => agr_mine($pdo, $u)));
        break;
    }
    case 'agreement_get': {
        $u = require_auth($pdo);
        $key = isset($body['key']) ? (string) $body['key'] : '';
        $set = agr_settings($pdo);
        if (!in_array($key, agr_keys_for_user($pdo, $u), true) || !agr_enabled($set, $key)) fail('This agreement is not open for your account.', 404);
        $s = $pdo->prepare('SELECT name, phone FROM users WHERE id = ?');
        $s->execute(array(intval($u['id'])));
        $me = $s->fetch(PDO::FETCH_ASSOC);
        ok(array('doc' => agr_document($pdo, $key, $set), 'name' => (string) $me['name'], 'phone' => (string) $me['phone']));
        break;
    }
    case 'agreement_sign': {
        $u = require_auth($pdo);
        $rl = 'agreement_sign:' . intval($u['id']);
        rate_limit_check($pdo, $rl, 20, 3600, 3600);
        rate_limit_fail($pdo, $rl);
        $r = agr_sign($pdo, $u, $body, isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '', isset($_SERVER['HTTP_USER_AGENT']) ? $_SERVER['HTTP_USER_AGENT'] : '');
        if (!$r['ok']) fail($r['message'], $r['code']);
        ok(array('id' => $r['id']));
        break;
    }
    case 'agreement_copy': {
        $u = require_auth($pdo);
        $c = agr_copy($pdo, isset($body['id']) ? $body['id'] : 0, intval($u['id']));
        if (!$c) fail('Not found.', 404);
        ok(array('copy' => $c));
        break;
    }
    case 'admin_agreement_get': {
        require_admin($pdo, 'owner.only');
        $set = agr_settings($pdo);
        $docs = array();
        foreach (agr_roles() as $k => $label) {
            $docs[] = array('key' => $k, 'label' => $label, 'on' => agr_enabled($set, $k),
                'text' => (isset($set['text_' . $k]) && $set['text_' . $k] !== '') ? $set['text_' . $k] : agr_builtin_text($k), 'preview' => agr_document($pdo, $k, $set));
        }
        $values = agr_value_defaults();
        foreach ($values as $k => $d) if (isset($set[$k])) $values[$k] = $set[$k];
        $rows = $pdo->query('SELECT s.id, s.role_key, s.signed_at, s.version, u.name, u.phone FROM agreement_signatures s LEFT JOIN users u ON u.id = s.user_id ORDER BY s.id DESC LIMIT 500')->fetchAll(PDO::FETCH_ASSOC);
        ok(array('docs' => $docs, 'values' => $values, 'signed' => $rows));
        break;
    }
    case 'admin_agreement_save': {
        require_admin($pdo, 'owner.only');
        $err = agr_admin_save($pdo, $body);
        if ($err !== '') fail($err, 422);
        ok(array('saved' => true));
        break;
    }
    case 'admin_agreement_copy': {
        require_admin($pdo, 'owner.only');
        $c = agr_copy($pdo, isset($body['id']) ? $body['id'] : 0, 0);
        if (!$c) fail('Not found.', 404);
        ok(array('copy' => $c));
        break;
    }
    }
} catch (Exception $e) {
    fail_ex($e, 'Agreements');
}
