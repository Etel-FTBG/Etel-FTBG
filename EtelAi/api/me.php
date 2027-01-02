<?php
// ETEL AI - "Privacy and memory". Signed-in members only, their own things only. POST, with the check value.
//   get                     the switches and the saved facts
//   use {name, on}          let ETEL AI use a company, or not
//   forget {key}            delete one saved fact
//   delete_all              every chat, saved fact and card
// ASCII only.
require_once __DIR__ . '/lib/core.php';
etelai_headers('POST, OPTIONS');
etelai_catch_all();

unset($_SERVER['HTTP_X_ETEL_SERVICE_KEY']); // this address is never called by another Etel server
try { $___s = __DIR__ . '/../../EtelGroup/php/coming_soon.php'; if (is_file($___s)) { require_once $___s; etel_soon_guard_json('me', array()); } } catch (Exception $e) {} catch (Throwable $e) {}
require_once __DIR__ . '/memory.php';
require_once __DIR__ . '/lib/session.php';
require_once __DIR__ . '/lib/prefs.php';
require_once __DIR__ . '/lib/keep.php';
require_once __DIR__ . '/lib/cards.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') etelai_fail('Unknown request.', 405);
$body = json_decode((string) file_get_contents('php://input', false, null, 0, 2000), true);
if (!is_array($body)) $body = array();
$action = isset($body['action']) && is_string($body['action']) ? $body['action'] : '';
$member = etelai_current_member(true);
if (!$member) etelai_fail('Please sign in.', 401);
$id = (int) $member['member_id'];
$pdo = etelai_db();
etelai_keep_cleanup($pdo);

function ok($d) { echo json_encode(array('ok' => true, 'data' => $d)); exit; }

if ($action === 'get') {
    etelai_mem_ensure_tables($pdo);
    $s = $pdo->prepare('SELECT fact_key AS `key`, fact_value AS text, DATE(updated_at) AS day FROM ' . etelai_mem_tbl($pdo, 'facts') . ' WHERE member_id = ? ORDER BY updated_at DESC LIMIT 100');
    $s->execute(array($id));
    ok(array('uses' => etelai_uses($member), 'facts' => $s->fetchAll(), 'keep_days' => etelai_keep_days($pdo)));
}
if ($action === 'use') {
    $name = isset($body['name']) && is_string($body['name']) ? $body['name'] : '';
    if (!etelai_use_set($member, $name, !empty($body['on']))) etelai_fail('Unknown request.', 400);
    ok(array('uses' => etelai_uses($member)));
}
if ($action === 'forget') {
    $key = isset($body['key']) && is_string($body['key']) ? $body['key'] : '';
    if ($key === '' || !etelai_mem_forget_fact($pdo, $id, $key)) etelai_fail('That is already deleted.', 404);
    ok(array('deleted' => true));
}
if ($action === 'delete_all') {
    etelai_mem_ensure_tables($pdo);
    etelai_cards_ensure($pdo);
    if (!etelai_mem_clear($pdo, $id)) etelai_fail('Could not delete just now. Please try again.', 500);
    $pdo->prepare('DELETE FROM ' . etelai_mem_tbl($pdo, 'facts') . ' WHERE member_id = ?')->execute(array($id));
    $pdo->prepare('DELETE FROM `' . etelai_cards_tbl() . "` WHERE member_id = ? AND state <> 'running'")->execute(array($id));
    ok(array('deleted' => true));
}
etelai_fail('Unknown request.', 400);
