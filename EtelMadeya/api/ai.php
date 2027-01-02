<?php
// ETEL AI's door into Etel-Madeya. LOOK ONLY: the driver's own cars and a car's place in the queue.
// POST { company: "madeya", tool, pass, args }. Key: ETELAI_PASS_KEY_MADEYA in includes/config.php. ASCII only.
require_once __DIR__ . '/../includes/config.php';
require_once __DIR__ . '/../includes/queue_logic.php';
require_once __DIR__ . '/../includes/stations.php';
require_once __DIR__ . '/../includes/queue_view.php';
require_once __DIR__ . '/../includes/driver_account.php';
require_once __DIR__ . '/../includes/etelid_bridge.php';
require_once __DIR__ . '/../includes/ai_pass.php';
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function aiNo($message, $code) { jsonResponse(['success' => false, 'message' => $message], $code); }

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') aiNo('Unknown request.', 405);
$body = json_decode((string) file_get_contents('php://input', false, null, 0, 8000), true);
if (!is_array($body)) $body = [];
$tool = isset($body['tool']) && is_string($body['tool']) ? $body['tool'] : '';
$args = isset($body['args']) && is_string($body['args']) ? $body['args'] : '';

try {
    $key = defined('ETELAI_PASS_KEY_MADEYA') ? (string) ETELAI_PASS_KEY_MADEYA : (string) getenv('ETELAI_PASS_KEY_MADEYA');
    $claims = madeyaAiPass(db()->getPDO(), 'madeya', $key, $tool, $body['pass'] ?? '', $args);
    if (!$claims) aiNo('The request from ETEL AI was not accepted.', 401);
    if ($tool !== 'fuel_my_cars' && $tool !== 'fuel_place') aiNo('Unknown tool.', 404);

    // Who is this, as EtelID says right now.
    $r = etelid_bridge_service_call('resolve', ['identifier' => (string) $claims['m']]);
    $m = is_array($r) && !empty($r['ok']) && !empty($r['member']) ? $r['member'] : null;
    if (!$m || ($m['etel_id'] ?? '') !== $claims['m']) aiNo('Could not check this EtelID right now. Please try again.', 401);
    if (($m['status'] ?? '') !== 'active') aiNo('This EtelID is not active.', 403);
    $member = substr(preg_replace('/\D+/', '', (string) ($m['phone'] ?? '')), -12);   // the same key "My cars" uses

    ensureDriverSavedCars();
    $cars = $member === '' ? [] : db()->fetchAll('SELECT plate_number, vehicle_type_id, nickname FROM driver_saved_cars WHERE member_key = ? ORDER BY id LIMIT 5', [$member]);

    if ($tool === 'fuel_my_cars') {
        $out = [];
        foreach ($cars as $c) {
            $st = madeyaDriverVehicleStatus($c['plate_number'], (int) $c['vehicle_type_id']);
            $out[] = ['plate' => $c['plate_number'], 'nickname' => (string) $c['nickname'], 'can_fuel_now' => $st['can_fuel_now'],
                'next_date' => $st['next_date'], 'last' => $st['last'], 'queue' => madeyaDriverQueueNow($c['plate_number'])];
        }
        jsonResponse(['success' => true, 'data' => ['cars' => $out]]);
    }

    // fuel_place: a plate the person typed, or their own saved cars. The same lookup as Check Position.
    $a = json_decode($args, true);
    $typed = isset($a['plate']) && is_string($a['plate']) ? trim(mb_substr($a['plate'], 0, 40)) : '';
    $plates = $typed !== '' ? [$typed] : array_column($cars, 'plate_number');
    $places = []; $choices = [];
    foreach ($plates as $p) {
        $rows = madeyaFindQueued($p);
        if (count($rows) > 1) { foreach ($rows as $row) $choices[] = ['plate' => $row['plate_number'], 'station' => $row['station_name']]; continue; }
        if ($rows) {
            $t = madeyaTurnInfo($rows[0]);
            $places[] = ['plate' => $rows[0]['plate_number'], 'station' => $rows[0]['station_name'], 'queue_type' => $rows[0]['queue_type'],
                'position' => $t['position'], 'ahead' => $t['ahead'], 'wait_minutes' => $t['wait_minutes'], 'eta' => $t['eta'],
                'fuel' => $t['fuel'], 'station_open' => $t['station_open']];
        }
    }
    jsonResponse(['success' => true, 'data' => ['places' => $places, 'choices' => $choices, 'saved_cars' => count($cars), 'asked' => $typed !== '']]);
} catch (Exception $e) {
    error_log('[ETEL AI] madeya: ' . $e->getMessage());
    aiNo('Etel-Madeya could not answer just now.', 500);
}
