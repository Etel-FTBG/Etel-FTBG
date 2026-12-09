<?php
// ============================================================
// Driver fix requests: the admin asks a waiting driver to correct or add something (selfie, licence, plate ...).
// Table driver_fix_requests: one OPEN request per driver (a new one closes the old). status: open | resubmitted | closed.
// ============================================================
if (!defined('APP_VER')) { http_response_code(403); exit; }

function etel_fix_items() {
    return array('selfie' => 'selfie', 'licence_photo' => 'licence photo', 'licence_details' => 'licence name, number or date of birth',
                 'plate' => 'plate number', 'vehicle' => 'vehicle type and details', 'vehicle_photos' => 'vehicle photos', 'other' => 'other (see the note)');
}

function etel_fix_ensure($pdo) {
    static $done = false;
    if ($done) return;
    $pdo->exec("CREATE TABLE IF NOT EXISTS driver_fix_requests (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        driver_user_id INT UNSIGNED NOT NULL,
        items VARCHAR(200) NOT NULL,
        note VARCHAR(300) NOT NULL DEFAULT '',
        status VARCHAR(12) NOT NULL DEFAULT 'open',
        created_by INT UNSIGNED NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL,
        resubmitted_at DATETIME NULL,
        KEY idx_dfr_driver (driver_user_id, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $done = true;
}

/* The driver's latest open or resubmitted request, or null. items comes back as a list of keys. */
function etel_fix_latest($pdo, $uid) {
    etel_fix_ensure($pdo);
    $s = $pdo->prepare("SELECT id, items, note, status, created_at, resubmitted_at FROM driver_fix_requests WHERE driver_user_id=? AND status <> 'closed' ORDER BY id DESC LIMIT 1");
    $s->execute(array(intval($uid)));
    $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) return null;
    $r['items'] = array_values(array_filter(explode(',', (string)$r['items'])));
    return $r;
}

/* The driver sent new details: mark the open request as resubmitted (called from driver_update_profile; never throws). */
function etel_fix_mark_resubmitted($pdo, $uid) {
    try {
        etel_fix_ensure($pdo);
        $pdo->prepare("UPDATE driver_fix_requests SET status='resubmitted', resubmitted_at=NOW() WHERE driver_user_id=? AND status='open'")->execute(array(intval($uid)));
    } catch (Exception $e) { error_log('[ETEL] fix resubmit: ' . $e->getMessage()); }
}
