<?php
// ETEL AI - settings kept in the database (limits, AI services and keys). ASCII only.
require_once __DIR__ . '/core.php';

function etelai_settings_tbl() { return DB_PREFIX . 'etelai_settings'; }

function etelai_settings_ensure($pdo) {
    static $done = false;
    if ($done) { return; }
    $pdo->exec('CREATE TABLE IF NOT EXISTS `' . etelai_settings_tbl() . '` (
        name VARCHAR(60) NOT NULL PRIMARY KEY,
        value MEDIUMTEXT NULL,
        updated_at DATETIME NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    $done = true;
}

function etelai_setting_get($pdo, $name) {
    etelai_settings_ensure($pdo);
    $s = $pdo->prepare('SELECT value FROM `' . etelai_settings_tbl() . '` WHERE name = ?');
    $s->execute(array($name));
    $v = $s->fetchColumn();
    return $v === false ? null : $v;
}

function etelai_setting_set($pdo, $name, $value) {
    etelai_settings_ensure($pdo);
    $s = $pdo->prepare('INSERT INTO `' . etelai_settings_tbl() . '` (name, value, updated_at) VALUES (?, ?, NOW())
        ON DUPLICATE KEY UPDATE value = VALUES(value), updated_at = NOW()');
    return $s->execute(array($name, $value));
}

// A number setting. The default row is written once, so the owner can edit it in the database.
function etelai_setting_int($pdo, $name, $default) {
    $v = etelai_setting_get($pdo, $name);
    if ($v === null) {
        $s = $pdo->prepare('INSERT IGNORE INTO `' . etelai_settings_tbl() . '` (name, value, updated_at) VALUES (?, ?, NOW())');
        $s->execute(array($name, (string) $default));
        return $default;
    }
    return is_numeric(trim($v)) ? (int) trim($v) : $default;
}

// ---- AI services and keys ----
// They used to live in api/providers.json inside the web folder. The first request takes that file
// over: keys go to the database, a copy that shows nothing on the web is kept, and the file is removed.

function etelai_providers_file() { return __DIR__ . '/../providers.json'; }

function etelai_providers_decode($raw) {
    $cfg = is_string($raw) ? json_decode($raw, true) : null;
    return (is_array($cfg) && isset($cfg['providers']) && is_array($cfg['providers'])) ? $cfg : null;
}

function etelai_providers_default() {
    $list = array();
    foreach (array('gemini' => 'Google Gemini', 'kimi' => 'Kimi', 'openrouter' => 'OpenRouter') as $id => $name) {
        $list[] = array('id' => $id, 'name' => $name, 'enabled' => false, 'keys' => array());
    }
    return array('providers' => $list, 'priority' => array('gemini', 'kimi', 'openrouter'));
}

function etelai_providers_import($pdo, $raw) {
    $s = $pdo->prepare('INSERT IGNORE INTO `' . etelai_settings_tbl() . '` (name, value, updated_at) VALUES (?, ?, NOW())');
    $s->execute(array('providers', $raw));
    // Remove the file only after the database gives the same text back.
    if (etelai_setting_get($pdo, 'providers') !== $raw) { return; }
    $backup = __DIR__ . '/../providers.backup.php';
    $text = "<?php http_response_code(404); exit; ?>\n" . $raw;
    if (@file_put_contents($backup, $text, LOCK_EX) === strlen($text)) {
        @unlink(etelai_providers_file());
    } else {
        error_log('[ETEL AI] could not write the keys copy; providers.json was left in place');
    }
}

function etelai_providers_load() {
    $pdo = etelai_db();
    $cfg = etelai_providers_decode(etelai_setting_get($pdo, 'providers'));
    if ($cfg) { return $cfg; }
    $raw = @file_get_contents(etelai_providers_file());
    $cfg = etelai_providers_decode($raw);
    if ($cfg) {
        etelai_providers_import($pdo, $raw);
        return $cfg;
    }
    return etelai_providers_default();
}

function etelai_providers_save($cfg) {
    return etelai_setting_set(etelai_db(), 'providers', json_encode($cfg, JSON_PRETTY_PRINT));
}
