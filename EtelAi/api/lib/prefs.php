<?php
// ETEL AI - what each member lets it use ("Privacy and memory"). ETEL Pay is OFF until the member turns it on.
// Help (a message to a person) has no switch. ASCII only.
require_once __DIR__ . '/core.php';

function etelai_use_defaults() {
    return array('ride' => true, 'delivery' => true, 'gebeya' => true, 'madeya' => true, 'id' => true, 'pay' => false);
}

function etelai_prefs_tbl() { return DB_PREFIX . 'etelai_prefs'; }

function etelai_prefs_ensure($pdo) {
    static $done = false;
    if ($done) { return; }
    $pdo->exec('CREATE TABLE IF NOT EXISTS `' . etelai_prefs_tbl() . '` (
        member_id INT NOT NULL, name VARCHAR(20) NOT NULL, is_on TINYINT(1) NOT NULL, updated_at DATETIME NOT NULL,
        PRIMARY KEY (member_id, name)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    $done = true;
}

function etelai_uses($member) {
    $out = etelai_use_defaults();
    $pdo = etelai_db();
    etelai_prefs_ensure($pdo);
    $s = $pdo->prepare('SELECT name, is_on FROM `' . etelai_prefs_tbl() . '` WHERE member_id = ?');
    $s->execute(array($member['member_id']));
    foreach ($s->fetchAll() as $r) { if (isset($out[$r['name']])) { $out[$r['name']] = (bool) $r['is_on']; } }
    return $out;
}

function etelai_may($member, $company) {
    if ($company === 'help') { return true; }
    $u = etelai_uses($member);
    return !empty($u[$company]);
}

function etelai_use_set($member, $name, $on) {
    if (!isset(etelai_use_defaults()[$name])) { return false; }
    $pdo = etelai_db();
    etelai_prefs_ensure($pdo);
    $pdo->prepare('INSERT INTO `' . etelai_prefs_tbl() . '` (member_id, name, is_on, updated_at) VALUES (?, ?, ?, NOW())
        ON DUPLICATE KEY UPDATE is_on = VALUES(is_on), updated_at = NOW()')->execute(array($member['member_id'], $name, $on ? 1 : 0));
    return true;
}
