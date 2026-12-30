<?php
// ============================================================
// ETEL AI - Admin dashboard stats  v1.0
// Deploy as: EtelAi/api/stats.php
//
// Simple counts for the admin dashboard. Authorized via the caller's own
// EtelID admin session (same check that gates the Settings/Memory panel
// itself) rather than a separately-typed secret. Returns no member names,
// no message content, no keys - just counts.
// ============================================================

header('Content-Type: application/json');
$_etel_o = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : ''; header('Access-Control-Allow-Origin: ' . (in_array($_etel_o, array('https://ethelmarket.com', 'https://etel.et', 'https://www.etel.et', 'https://id.etel.et'), true) ? $_etel_o : 'https://ethelmarket.com')); header('Vary: Origin');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit; }

require_once __DIR__ . '/secrets.php';
require_once __DIR__ . '/lib/core.php';
etelai_catch_all();
require_once __DIR__ . '/admin-check.php';

$pdo = etelai_db();
etelai_require_admin();

$p = DB_PREFIX;
$stats = array('members_remembered' => 0, 'total_facts' => 0, 'messages_last_7d' => 0, 'memory_installed' => false);

try {
    $stats['members_remembered'] = (int)$pdo->query("SELECT COUNT(DISTINCT member_id) FROM {$p}etelai_facts")->fetchColumn();
    $stats['total_facts']        = (int)$pdo->query("SELECT COUNT(*) FROM {$p}etelai_facts")->fetchColumn();
    $stats['messages_last_7d']   = (int)$pdo->query("SELECT COUNT(*) FROM {$p}etelai_messages WHERE created_at > DATE_SUB(NOW(), INTERVAL 7 DAY)")->fetchColumn();
    $stats['memory_installed']   = true;
} catch (Exception $e) {
    // Tables not installed yet - memory_installed stays false, everything else 0.
}

echo json_encode(array('ok' => true, 'data' => $stats));
