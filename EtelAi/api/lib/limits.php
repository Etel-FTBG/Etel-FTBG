<?php
// ETEL AI - daily limits, counted on the server. ASCII only.
// Settings (table etelai_settings): limit_guest_day, limit_member_day, limit_total_tokens_day.
require_once __DIR__ . '/settings.php';

function etelai_quota_tbl() { return DB_PREFIX . 'etelai_quota'; }

function etelai_quota_ensure($pdo) {
    static $done = false;
    if ($done) { return; }
    $pdo->exec('CREATE TABLE IF NOT EXISTS `' . etelai_quota_tbl() . '` (
        day DATE NOT NULL,
        who VARCHAR(80) NOT NULL,
        questions INT NOT NULL DEFAULT 0,
        tokens BIGINT NOT NULL DEFAULT 0,
        PRIMARY KEY (day, who)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    $done = true;
}

// The day in Addis Ababa time (UTC+3).
function etelai_today() { return gmdate('Y-m-d', time() + 3 * 3600); }

// Who is counted: the member, or without sign-in the visitor address. Only a hash of the address is kept.
function etelai_quota_who($member) {
    if ($member) { return 'm:' . (int) $member['member_id']; }
    $ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '';
    $bin = @inet_pton($ip);
    if ($bin !== false && strlen($bin) === 16) { $ip = bin2hex(substr($bin, 0, 8)); } // one IPv6 network = one visitor
    return 'g:' . substr(hash('sha256', $ip), 0, 40);
}

function etelai_total_reached($pdo) {
    etelai_quota_ensure($pdo);
    $limit = etelai_setting_int($pdo, 'limit_total_tokens_day', 1000000);
    $s = $pdo->prepare('SELECT tokens FROM `' . etelai_quota_tbl() . "` WHERE day = ? AND who = 'total'");
    $s->execute(array(etelai_today()));
    return (int) $s->fetchColumn() >= $limit;
}

// Takes one question for this person. Returns '' when allowed, or 'total', 'member' or 'guest'.
function etelai_quota_take($pdo, $member) {
    if (etelai_total_reached($pdo)) { return 'total'; }
    $limit = $member ? etelai_setting_int($pdo, 'limit_member_day', 40) : etelai_setting_int($pdo, 'limit_guest_day', 5);
    $who = etelai_quota_who($member);
    $day = etelai_today();
    $pdo->prepare('INSERT IGNORE INTO `' . etelai_quota_tbl() . '` (day, who) VALUES (?, ?)')->execute(array($day, $who));
    // One statement, so two fast requests cannot both take the last question.
    $s = $pdo->prepare('UPDATE `' . etelai_quota_tbl() . '` SET questions = questions + 1 WHERE day = ? AND who = ? AND questions < ?');
    $s->execute(array($day, $who, $limit));
    if ($s->rowCount() === 1) { return ''; }
    return $member ? 'member' : 'guest';
}

function etelai_tokens_add($pdo, $tokens) {
    etelai_quota_ensure($pdo);
    $s = $pdo->prepare('INSERT INTO `' . etelai_quota_tbl() . "` (day, who, tokens) VALUES (?, 'total', ?)
        ON DUPLICATE KEY UPDATE tokens = tokens + VALUES(tokens)");
    $s->execute(array(etelai_today(), max(0, (int) $tokens)));
}

function etelai_limit_text($kind, $amharic) {
    if ($amharic) {
        // Amharic draft - needs a native speaker.
        if ($kind === 'guest') { return "\xe1\x8b\x9b\xe1\x88\xac \xe1\x8b\xab\xe1\x88\x88\xe1\x8b\x8d \xe1\x8a\x90\xe1\x8c\xbb \xe1\x8c\xa5\xe1\x8b\xab\xe1\x89\x84 \xe1\x8a\xa0\xe1\x88\x8d\xe1\x89\x8b\xe1\x88\x8d\xe1\x8d\xa2 \xe1\x89\xa0 EtelID \xe1\x8b\xad\xe1\x8c\x8d\xe1\x89\xa1 \xe1\x8b\x88\xe1\x8b\xad\xe1\x88\x9d \xe1\x8a\x90\xe1\x8c\x88 \xe1\x8b\xad\xe1\x88\x9e\xe1\x8a\xad\xe1\x88\xa9\xe1\x8d\xa2"; }
        return "\xe1\x8b\xa8\xe1\x8b\x9b\xe1\x88\xac\xe1\x8b\x8d \xe1\x8c\x88\xe1\x8b\xb0\xe1\x89\xa5 \xe1\x8a\xa0\xe1\x88\x8d\xe1\x89\x8b\xe1\x88\x8d\xe1\x8d\xa2 \xe1\x8a\xa5\xe1\x89\xa3\xe1\x8a\xad\xe1\x8b\x8e \xe1\x8a\x90\xe1\x8c\x88 \xe1\x8b\xad\xe1\x88\x9e\xe1\x8a\xad\xe1\x88\xa9\xe1\x8d\xa2";
    }
    if ($kind === 'guest') { return 'You have used the free questions for today. Sign in with EtelID, or come back tomorrow.'; }
    if ($kind === 'member') { return 'You have used your questions for today. Please come back tomorrow.'; }
    return 'ETEL AI has reached its limit for today. Please try again tomorrow.';
}
