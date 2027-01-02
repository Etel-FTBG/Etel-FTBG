<?php
// ETEL AI - the cards on screen. A "confirm" card is a row made by the server: who it is for, the exact
// details and price, and 5 minutes. Only a press on its button by that signed-in member runs it, once.
// The AI's words cannot run anything. ASCII only.
require_once __DIR__ . '/company.php';

define('ETELAI_CARD_MINUTES', 5);

function etelai_cards_tbl() { return DB_PREFIX . 'etelai_cards'; }

function etelai_cards_ensure($pdo) {
    static $done = false;
    if ($done) return;
    $pdo->exec('CREATE TABLE IF NOT EXISTS `' . etelai_cards_tbl() . '` (
        id CHAR(32) NOT NULL PRIMARY KEY,
        member_id INT NOT NULL,
        type VARCHAR(20) NOT NULL,
        details MEDIUMTEXT NOT NULL,
        state VARCHAR(10) NOT NULL DEFAULT \'open\',
        result TEXT NULL,
        created_at DATETIME NOT NULL,
        expires_at DATETIME NOT NULL,
        KEY idx_member (member_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    $done = true;
}

// Card types with a Confirm button => array(company, tool that does it).
function etelai_card_actions() {
    return array('ride' => array('ride', 'ride_book'), 'cancel' => array('ride', 'ride_cancel'), 'order' => array('delivery', 'order_place'),
        'help' => array('help', 'help_send'));
}

function etelai_card_make($member, $type, $details) {
    $pdo = etelai_db();
    etelai_cards_ensure($pdo);
    $id = bin2hex(random_bytes(16));
    // A help message takes time to read and change, and costs nothing: it waits longer.
    $minutes = $type === 'help' ? 30 : ETELAI_CARD_MINUTES;
    $pdo->prepare('INSERT INTO `' . etelai_cards_tbl() . '` (id, member_id, type, details, created_at, expires_at)
        VALUES (?, ?, ?, ?, NOW(), DATE_ADD(NOW(), INTERVAL ' . (int) $minutes . ' MINUTE))')
        ->execute(array($id, $member['member_id'], $type, json_encode($details)));
    return etelai_card_view($id, $type, $details);
}

function etelai_card_get($member, $id) {
    $pdo = etelai_db();
    etelai_cards_ensure($pdo);
    $s = $pdo->prepare('SELECT id, type, details, state, result, (expires_at > NOW()) AS fresh
        FROM `' . etelai_cards_tbl() . '` WHERE id = ? AND member_id = ?');
    $s->execute(array((string) $id, $member['member_id']));
    $c = $s->fetch();
    if (!$c) return null;
    $c['details'] = json_decode($c['details'], true);
    return $c;
}

// open -> running, in one statement: of two fast presses only one gets it.
function etelai_card_claim($member, $id) {
    $s = etelai_db()->prepare('UPDATE `' . etelai_cards_tbl() . "` SET state = 'running'
        WHERE id = ? AND member_id = ? AND state = 'open' AND expires_at > NOW()");
    $s->execute(array((string) $id, $member['member_id']));
    return $s->rowCount() === 1;
}

function etelai_card_state($id, $state, $result = null) {
    etelai_db()->prepare('UPDATE `' . etelai_cards_tbl() . '` SET state = ?, result = ? WHERE id = ?')
        ->execute(array($state, $result === null ? null : json_encode($result), $id));
}

// What the screen gets. The price hold and map points stay on the server.
function etelai_card_view($id, $type, $d) {
    $v = array('id' => $id, 'type' => $type, 'can_confirm' => isset(etelai_card_actions()[$type]));
    foreach (array('destination', 'distance_km', 'vehicle_type', 'fare', 'surge', 'payment_method', 'hold_seconds', 'shop', 'items',
        'subtotal', 'delivery_fee', 'service_charge', 'total', 'options', 'status', 'about', 'category', 'subject', 'body') as $k) {
        if (isset($d[$k])) $v[$k] = $d[$k];
    }
    return $v;
}
