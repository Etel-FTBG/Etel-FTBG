<?php
// ============================================================
// ETEL AI - chat endpoint. Deploy as: EtelAi/api/chat.php (with the api/lib folder).
// Limits and size caps are checked first, then the answer comes from the AI service
// that is switched on. Nothing can be booked, ordered or cancelled from here.
// ASCII only.
// ============================================================

require_once __DIR__ . '/lib/core.php';
etelai_headers();
etelai_catch_all();

$action = isset($_GET['action']) && is_string($_GET['action']) ? $_GET['action'] : '';

/* Coming Soon gate (EtelGroup/php/coming_soon.php, switched in Etel-ID > Settings): strangers get a 503 while it is ON. Fails open. Emergency OFF: empty file EtelGroup/php/data/SOON_OFF. */
unset($_SERVER['HTTP_X_ETEL_SERVICE_KEY']); // this address is never called by another Etel server
try { $___s = __DIR__ . '/../../EtelGroup/php/coming_soon.php'; if (is_file($___s)) { require_once $___s; etel_soon_guard_json($action, array('ping', 'health')); } } catch (Exception $e) {} catch (Throwable $e) {}
require_once __DIR__ . '/memory.php';
require_once __DIR__ . '/lib/ai.php';
require_once __DIR__ . '/lib/session.php';
require_once __DIR__ . '/lib/keep.php';

define('OLLAMA_URL', getenv('OLLAMA_URL') ?: 'http://127.0.0.1:11434');
define('ETELAI_MAX_BODY', 250000);
define('ETELAI_MAX_MESSAGE', 2000);
define('ETELAI_MAX_HISTORY', 10);

function ok($d)            { echo json_encode(array('ok' => true,  'data' => $d)); exit; }
function err($m, $c = 400) { etelai_fail($m, $c); }

// ---- Request ----
$raw = (string) file_get_contents('php://input', false, null, 0, ETELAI_MAX_BODY + 1);
if (strlen($raw) > ETELAI_MAX_BODY) err('This message is too big.', 413);
$body = json_decode($raw, true);
if (!is_array($body)) $body = array();

function etelai_in($body, $key) {
    $v = isset($body[$key]) ? $body[$key] : (isset($_GET[$key]) ? $_GET[$key] : '');
    return is_string($v) ? $v : '';
}
$action = etelai_in($body, 'action') !== '' ? etelai_in($body, 'action') : 'chat';
// Only these page names are used; anything else counts as the ETEL AI page.
$project = etelai_in($body, 'project');
if (!in_array($project, array('etel-ai', 'etel-os', 'customer-page', 'delivery', 'ride', 'gebeya', 'pay', 'taxi', 'madeya', 'track', 'etel-group', 'etel-id'), true)) {
    $project = 'etel-ai';
}

// Reading is open to a GET. Everything that changes something must be a POST.
if ($_SERVER['REQUEST_METHOD'] !== 'POST' && !in_array($action, array('history', 'list_conversations', 'list_providers'), true)) {
    err('Unknown request.', 405);
}
$member   = etelai_current_member();
$token    = etelai_cookie_value(ETELAI_COOKIE); // hidden from the AI if it ever shows up in a text
$memberId = $member ? (int) $member['member_id'] : 0;
if ($member) etelai_keep_cleanup(etelai_db());

// ---- action=list_providers: safe fields only (no keys, no base URLs) so
// the chat UI can offer a model picker without ever seeing a secret ----
if ($action === 'list_providers') {
    $cfg = etelai_providers_load();
    $out = array();
    foreach ($cfg['providers'] as $p) {
        $out[] = array(
            'id'      => $p['id'],
            'name'    => isset($p['name']) ? $p['name'] : $p['id'],
            'enabled' => !empty($p['enabled']),
        );
    }
    ok(array('providers' => $out));
}

// ---- action=history: restore recent conversation for the widget ----
if ($action === 'history') {
    if (!$member) ok(array('messages' => array(), 'signed_in' => false));
    $pdoH = etelai_db();
    $convId = isset($_GET['conversation_id']) ? (int) $_GET['conversation_id'] : (isset($body['conversation_id']) ? (int) $body['conversation_id'] : 0);
    $limit = etelai_in($body, 'full') !== '' ? 200 : 14;   // the app opens a whole chat, the small helper its end
    if ($convId === -1) {
        ok(array('messages' => etelai_mem_old($pdoH, $memberId, $limit), 'signed_in' => true, 'member_name' => $member['full_name'], 'conversation_id' => -1));
    }
    if (!$convId) {
        $convId = etelai_conv_most_recent($pdoH, $memberId);
    } elseif (!etelai_conv_owned($pdoH, $convId, $memberId)) {
        ok(array('messages' => array(), 'signed_in' => true, 'member_name' => $member['full_name'], 'conversation_id' => null));
    }
    $msgs = etelai_mem_recent($pdoH, $memberId, $limit, $convId ?: null);
    ok(array(
        'messages'        => $msgs,
        'signed_in'       => true,
        'member_name'     => $member['full_name'],
        'conversation_id' => $convId,
    ));
}

// ---- action=list_conversations: sidebar/history list ----
if ($action === 'list_conversations') {
    if (!$member) err('Not signed in.', 401);
    $pdoL = etelai_db();
    etelai_conv_ensure_table($pdoL);
    $stmt = $pdoL->prepare('SELECT id, title, pinned, starred, created_at, updated_at FROM ' . etelai_conv_tbl() . ' WHERE member_id = ? ORDER BY pinned DESC, updated_at DESC LIMIT 100');
    $stmt->execute(array(intval($member['member_id'])));
    $list = $stmt->fetchAll(PDO::FETCH_ASSOC);
    if (etelai_mem_has_old($pdoL, $memberId)) {
        $list[] = array('id' => -1, 'title' => '', 'pinned' => 0, 'starred' => 0, 'created_at' => null, 'updated_at' => null);
    }
    ok(array('conversations' => $list));
}

// ---- action=toggle_pin / action=toggle_star ----
if ($action === 'toggle_pin' || $action === 'toggle_star') {
    if (!$member) err('Not signed in.', 401);
    $convId = isset($body['conversation_id']) ? (int) $body['conversation_id'] : 0;
    $value  = !empty($body['value']) ? 1 : 0;
    if (!$convId) err('conversation_id is required.');
    $field = ($action === 'toggle_pin') ? 'pinned' : 'starred';
    $pdoT = etelai_db();
    etelai_conv_ensure_table($pdoT);
    $stmt = $pdoT->prepare('UPDATE ' . etelai_conv_tbl() . " SET {$field} = ? WHERE id = ? AND member_id = ?");
    $stmt->execute(array($value, $convId, intval($member['member_id'])));
    ok(array($field => (bool) $value));
}

// ---- action=rename_conversation ----
if ($action === 'rename_conversation') {
    if (!$member) err('Not signed in.', 401);
    $convId = isset($body['conversation_id']) ? (int) $body['conversation_id'] : 0;
    $title  = isset($body['title']) ? trim($body['title']) : '';
    if (!$convId || $title === '') err('conversation_id and title are required.');
    $pdoR = etelai_db();
    etelai_conv_ensure_table($pdoR);
    $stmt = $pdoR->prepare('UPDATE ' . etelai_conv_tbl() . ' SET title = ? WHERE id = ? AND member_id = ?');
    $stmt->execute(array(substr($title, 0, 160), $convId, intval($member['member_id'])));
    ok(array('renamed' => $stmt->rowCount() > 0));
}

// ---- action=delete_conversation ----
if ($action === 'delete_conversation') {
    if (!$member) err('Not signed in.', 401);
    $convId = isset($body['conversation_id']) ? (int) $body['conversation_id'] : 0;
    if (!$convId) err('conversation_id is required.');
    $pdoD = etelai_db();
    if ($convId === -1) { etelai_mem_delete_old($pdoD, $memberId); ok(array('deleted' => true)); }
    etelai_conv_ensure_table($pdoD);
    etelai_mem_ensure_conversation_columns($pdoD);
    $check = $pdoD->prepare('SELECT id FROM ' . etelai_conv_tbl() . ' WHERE id = ? AND member_id = ?');
    $check->execute(array($convId, intval($member['member_id'])));
    if (!$check->fetch()) err('Conversation not found.', 404);
    $pdoD->prepare('DELETE FROM ' . etelai_mem_tbl($pdoD, 'messages') . ' WHERE conversation_id = ? AND member_id = ?')->execute(array($convId, intval($member['member_id'])));
    $pdoD->prepare('DELETE FROM ' . etelai_conv_tbl() . ' WHERE id = ? AND member_id = ?')->execute(array($convId, intval($member['member_id'])));
    ok(array('deleted' => true));
}

// ---- action=clear_history: "start fresh chat" button in the widget ----
if ($action === 'clear_history') {
    if (!$member) err('Not signed in.', 401);
    $done = etelai_mem_clear(etelai_db(), intval($member['member_id']));
    ok(array('cleared' => $done));
}

// ---- action=chat (default) ----
if ($action !== 'chat') err('Unknown request.');
$message = trim(etelai_in($body, 'message'));
if ($message === '') err('Please write a message.');
if (mb_strlen($message, 'UTF-8') > ETELAI_MAX_MESSAGE) err('This message is too long. The limit is ' . ETELAI_MAX_MESSAGE . ' letters.');

// Only used to prefer a key tagged for this kind of task.
$taskTag = etelai_in($body, 'skill_category');
if ($taskTag !== 'coding' && $taskTag !== 'general') $taskTag = '';

$pdo     = etelai_db();
$amharic = (bool) preg_match('/\p{Ethiopic}/u', $message);

// The daily limit, before any work is done.
$stop = etelai_quota_take($pdo, $member);
if ($stop !== '') err(etelai_limit_text($stop, $amharic || etelai_in($body, 'lang') === 'am'), 429);

$facts = $member ? etelai_mem_get_facts($pdo, $memberId) : array();

// Which chat this belongs to. A chat must belong to the member.
//   chat number given      -> that chat
//   chat number empty      -> a new chat ("New chat" button)
//   no chat number at all  -> continue the last chat (the small helper inside other pages)
$convId = null;
if ($member) {
    if (array_key_exists('conversation_id', $body)) {
        $convId = (int) $body['conversation_id'];
        if ($convId && ($convId < 0 || !etelai_conv_owned($pdo, $convId, $memberId))) $convId = 0;
    } else {
        $convId = (int) etelai_conv_most_recent($pdo, $memberId);
    }
    if ($convId) {
        etelai_conv_touch($pdo, $convId, $memberId);
    } else {
        $convId = etelai_conv_create($pdo, $memberId, $message);
    }
}

// "remember ..." and "forget ..." are done here, without the AI.
if ($member) {
    $cmd = etelai_mem_extract_command($message);
    if ($cmd) {
        // The ID number (FIN) is never kept or shown back.
        if (!empty($member['fin'])) $cmd['text'] = str_ireplace($member['fin'], '[hidden]', $cmd['text']);
        $cmd['text'] = (string) preg_replace('/(?<!\d)(?:\d[ \-]?){11,15}\d(?!\d)/', '[hidden]', $cmd['text']);
        $keyName = etelai_mem_note_key($cmd['text']);
        if ($cmd['op'] === 'remember') {
            $done  = etelai_mem_set_fact($pdo, $memberId, $keyName, $cmd['text']);
            $reply = $done ? 'Got it - I will remember that: "' . $cmd['text'] . '"' : 'I could not save that just now. Please try again later.';
            $flag  = $done ? 'saved' : 'failed';
        } else {
            $done = etelai_mem_forget_fact($pdo, $memberId, $keyName);
            if (!$done) {
                foreach ($facts as $fk => $fv) {
                    if (stripos($fv, $cmd['text']) !== false && etelai_mem_forget_fact($pdo, $memberId, $fk)) { $done = true; break; }
                }
            }
            $reply = $done ? 'Done - I have forgotten that.' : 'I could not find that in my memory of you.';
            $flag  = $done ? 'forgot' : 'not-found';
        }
        etelai_mem_save_turn($pdo, $memberId, $project, 'user', $message, null, null, $convId);
        etelai_mem_save_turn($pdo, $memberId, $project, 'assistant', $reply, null, null, $convId);
        ok(array('reply' => $reply, 'member_name' => $member['full_name'], 'companies' => $member['companies'], 'memory' => $flag, 'conversation_id' => $convId));
    }
}

// ---- Which AI service answers: the server decides ----
$providersCfg = etelai_providers_load();
$activeProvider = etelai_pick_provider($providersCfg, $message);
$preferred = etelai_in($body, 'preferred_provider');
if ($preferred !== '') {
    foreach ($providersCfg['providers'] as $p) {
        if ($p['id'] === $preferred && !empty($p['enabled'])) { $activeProvider = $p; break; }
    }
}
if (!$activeProvider) err('ETEL AI is not set up yet. Please try again later.', 503);

// History: from the server for members (this chat only); from the browser for visitors.
$histMsgs = array();
if ($member) {
    if ($convId) $histMsgs = etelai_mem_recent($pdo, $memberId, ETELAI_MAX_HISTORY, $convId);
} else {
    $sentHistory = isset($body['history']) && is_array($body['history']) ? $body['history'] : array();
    $histMsgs = array_slice($sentHistory, -ETELAI_MAX_HISTORY);
}

$messages = array(array('role' => 'system', 'content' => etelai_system_prompt($member, $project, $facts, $amharic)));
foreach ($histMsgs as $h) {
    if (!is_array($h) || empty($h['role']) || !isset($h['content']) || !is_string($h['content'])) continue;
    if ($h['role'] !== 'user' && $h['role'] !== 'assistant') continue;
    $messages[] = array('role' => $h['role'], 'content' => etelai_scrub(mb_substr($h['content'], 0, ETELAI_MAX_MESSAGE, 'UTF-8'), $member, $token));
}
$messages[] = array('role' => 'user', 'content' => etelai_scrub($message, $member, $token));

// ---- Ask ----
$toolsForThisCall = null;
$toolExtra = array();
// Only the app can show cards. The small helper inside other pages gets no company tools yet.
if ($member && !empty($body['cards'])) {
    $toolsForThisCall = etelai_agent_tools($member);
    $toolExtra = array(
        'pickup_lat' => isset($body['pickup_lat']) ? floatval($body['pickup_lat']) : null,
        'pickup_lng' => isset($body['pickup_lng']) ? floatval($body['pickup_lng']) : null,
    );
}

$reply = null;
$lastError = '';
if ($activeProvider['id'] === 'ollama') {
    try {
        $reply = etelai_call_ollama(!empty($activeProvider['keys'][0]['model']) ? $activeProvider['keys'][0]['model'] : 'tinyllama', $messages);
    } catch (Exception $e) { $lastError = $e->getMessage(); }
} else {
    // First the chosen service, then the other ones that are on.
    $tryOrder = array($activeProvider['id']);
    $byId = array();
    foreach ($providersCfg['providers'] as $p) $byId[$p['id']] = $p;
    foreach (array('gemini', 'kimi', 'openrouter') as $other) {
        if (isset($byId[$other]) && !empty($byId[$other]['enabled']) && !in_array($other, $tryOrder, true)) $tryOrder[] = $other;
    }
    foreach ($tryOrder as $pid) {
        try {
            $reply = etelai_try_provider_keys($providersCfg, $pid, $messages, $toolsForThisCall, $toolExtra, $taskTag, $member);
            break;
        } catch (Exception $e) {
            $lastError = $e->getMessage();
            error_log('[ETEL AI] all ' . $pid . ' keys failed: ' . $lastError);
        }
    }
}
if ($reply === null) etelai_fail('ETEL AI cannot answer right now. Please try again in a moment.', 503, 'no answer: ' . $lastError);

$usage = isset($GLOBALS['etelai_last_usage']) ? $GLOBALS['etelai_last_usage'] : array();
if ($member) {
    etelai_mem_save_turn($pdo, $memberId, $project, 'user', $message, null, null, $convId);
    etelai_mem_save_turn($pdo, $memberId, $project, 'assistant', $reply,
        isset($usage['in']) ? $usage['in'] : null, isset($usage['out']) ? $usage['out'] : null, $convId);
}

ok(array(
    'reply'           => $reply,
    'cards'           => isset($GLOBALS['etelai_cards']) ? array_values($GLOBALS['etelai_cards']) : array(),
    'member_name'     => $member ? $member['full_name'] : null,
    'companies'       => $member ? $member['companies'] : array(),
    'provider'        => $activeProvider['name'],
    'provider_id'     => $activeProvider['id'],
    'usage'           => $usage,
    'conversation_id' => $convId,
));
