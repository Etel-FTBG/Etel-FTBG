<?php
/* The driving licence as the 4th driver document (end date + photo, checked by staff like insurance, technical inspection and road fund). ASCII only.
 * Columns on ride_drivers: driving_licence_expiry_date, driving_licence_receipt_url (added on first use). The driver sends a new end date + photo in the app (Documents),
 * staff approve it (driver_compliance_requests), the traffic check (nfc_driver_status) and the expiry reminders (lib/driver_docs.php) read the same date.
 * DDL: call this only outside a transaction. */
if (!function_exists('etel_licence_doc_ensure')) {

function etel_compliance_doc_types() { return array('insurance', 'technical_inspection', 'road_fund', 'driving_licence'); }

function etel_licence_doc_ensure($pdo) {
    static $done = false;
    if ($done) return;
    $done = true;
    try {
        $have = array();
        foreach ($pdo->query('SHOW COLUMNS FROM ride_drivers')->fetchAll(PDO::FETCH_ASSOC) as $c) $have[strtolower($c['Field'])] = true;
        if (empty($have['driving_licence_expiry_date'])) $pdo->exec('ALTER TABLE ride_drivers ADD COLUMN driving_licence_expiry_date DATE NULL');
        if (empty($have['driving_licence_receipt_url'])) $pdo->exec("ALTER TABLE ride_drivers ADD COLUMN driving_licence_receipt_url VARCHAR(500) DEFAULT ''");
    } catch (Exception $e) { error_log('[ETEL][licence] add columns: ' . $e->getMessage()); }
    try {   // the review queue was made with doc_type ENUM(3 names): a text column takes the 4th
        foreach ($pdo->query("SHOW COLUMNS FROM driver_compliance_requests LIKE 'doc_type'")->fetchAll(PDO::FETCH_ASSOC) as $c) {
            if (stripos((string) $c['Type'], 'enum') === 0) $pdo->exec('ALTER TABLE driver_compliance_requests MODIFY doc_type VARCHAR(40) NOT NULL');
        }
    } catch (Exception $e) { /* the table does not exist yet: it is created with a text column */ }
}

}
