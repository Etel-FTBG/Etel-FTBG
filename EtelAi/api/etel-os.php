<?php
// ============================================================
// ETEL AI - old sign-in address. File: EtelAi/api/etel-os.php
// Signing in here is closed: people sign in with EtelID (see auth.php).
// ASCII only.
// ============================================================

require_once __DIR__ . '/lib/core.php';
etelai_headers('GET, POST, OPTIONS');

$action = isset($_GET['action']) && is_string($_GET['action']) ? $_GET['action'] : 'status';
if ($action === 'status') {
    echo json_encode(array('ok' => true, 'data' => array('project' => 'Etel-ID Connector', 'status' => 'online')));
    exit;
}
etelai_fail('Sign in with EtelID', 410);
