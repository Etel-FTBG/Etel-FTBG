<?php
/* Etel Madeya - Admin: the SMS settings of "tell me when 3 cars are left". The key is never sent back to the browser. Plain ASCII. */

require_once __DIR__ . '/queue_alerts.php';

function madeyaAdminAlertAction($action) {
    $state = function () {
        return ['success' => true, 'sms_on' => madeyaAlertGet('sms_on', '0') === '1', 'has_key' => madeyaSmsKey() !== '', 'limit' => madeyaSmsDailyLimit(), 'used_today' => madeyaSmsUsedToday(),
                'failed_today' => (int)db()->fetchOne("SELECT COUNT(*) AS n FROM queue_alerts WHERE channel = 'sms' AND status = 'failed' AND sent_at >= ?", [date('Y-m-d 00:00:00')])['n']];
    };
    ensureAlertTables();
    if ($action === 'get_alert_config') jsonResponse($state());
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') jsonResponse(['success' => false, 'message' => 'Invalid request'], 400);
    if ($action === 'save_alert_config') {
        $key = trim((string)($_POST['sms_key'] ?? ''));
        $limit = (int)($_POST['limit'] ?? 100);
        if (strlen($key) > 200) jsonResponse(['success' => false, 'message' => 'Check the key: it is too long.'], 400);
        if ($limit < 0 || $limit > 5000) jsonResponse(['success' => false, 'message' => 'The daily limit must be 0 to 5000.'], 400);
        if ($key !== '') madeyaAlertSet('sms_key', $key);   // empty = keep the saved key
        madeyaAlertSet('sms_limit', $limit);
        madeyaAlertSet('sms_on', !empty($_POST['sms_on']) && $_POST['sms_on'] !== '0' ? '1' : '0');
        db()->insert('activity_log', ['admin_id' => $_SESSION['admin_id'], 'action' => 'alert_sms_settings', 'details' => 'Changed the SMS alert settings', 'ip_address' => getClientIP()]);
        jsonResponse(['message' => 'Saved'] + $state());
    }
    // test_alert_sms: one real SMS to a number the admin types
    if (!checkRateLimit('madeya_sms_test', 3, 600, 'admin' . (int)$_SESSION['admin_id'])) jsonResponse(['success' => false, 'message' => 'Wait a few minutes before the next test.'], 429);
    $to = madeyaMsisdn($_POST['phone'] ?? '');
    if ($to === '') jsonResponse(['success' => false, 'message' => 'Enter a phone number, for example 0911234567.'], 400);
    if (madeyaSmsKey() === '') jsonResponse(['success' => false, 'message' => 'Save the SMS key first.'], 400);
    $r = madeyaSmsSend($to, 'Etel-Madeya: this is a test message.');
    jsonResponse(['success' => $r === 'sent', 'message' => $r === 'sent' ? 'Test SMS sent.' : 'The SMS service did not accept it. Check the key and your SMS package.']);
}
