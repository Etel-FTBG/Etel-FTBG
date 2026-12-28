<?php
// ═══════════════════════════════════════════════════════════════════
// ETEL MADEYA - DRIVER & CONTROLLER API
// ═══════════════════════════════════════════════════════════════════

require_once __DIR__ . '/../includes/config.php';
require_once __DIR__ . '/../includes/queue_logic.php';
require_once __DIR__ . '/../includes/stations.php';
require_once __DIR__ . '/../includes/import_logic.php';
require_once __DIR__ . '/../includes/queue_view.php';
require_once __DIR__ . '/../includes/driver_account.php';
require_once __DIR__ . '/../includes/site_content.php';

header('Content-Type: application/json; charset=utf-8');

$action = $_GET['action'] ?? $_POST['action'] ?? '';

/* Coming Soon gate (EtelGroup/php/coming_soon.php, switched in Etel-ID > Settings): strangers get a 503 while it is ON. Fails open. Emergency OFF: empty file EtelGroup/php/data/SOON_OFF. */
try { $___s = __DIR__ . '/../../EtelGroup/php/coming_soon.php'; if (is_file($___s)) { require_once $___s; etel_soon_guard_json($action, array('ping', 'health')); } } catch (Exception $e) {} catch (Throwable $e) {}

// ─── DUPLICATE / RATIONING PROTECTION ────────────────────────────────
// Ported from the EtelMadeya WordPress plugin's madeya_ajax_register()
// (ajax/queue.php) - same three guards, same order: is this vehicle
// type served at this station today, does the plate's parity match
// this station's odd/even rule, and has this exact plate+type already
// received fuel today at ANY station (cross-station on purpose - the
// whole point is stopping a vehicle from double-dipping the daily fuel
// ration by visiting a second station after already being served).
// Implemented in includes/queue_logic.php (madeyaVehicleTypeAllowed,
// madeyaParityViolation, madeyaServedTodayConflict, madeyaRegisterVehicle)
// so the NFC auto-register endpoint can reuse the exact same rules.

try {
    switch ($action) {
        
        // ─── DRIVER ENDPOINTS ───────────────────────────────────────
        
        case 'check_position':
            madeyaDriverGate();
            madeyaCheckPosition(sanitize($_GET['plate'] ?? ''));
            break;
            
        case 'register':
            // Signed-in staff only; the car always goes to the station of the sign-in.
            requireControllerAuth();
            $controllerId = (int)$_SESSION['controller_id'];
            $plate = $_POST['plate_number'] ?? '';
            $vehicleTypeId = (int)($_POST['vehicle_type_id'] ?? 0);
            $driverName = sanitize($_POST['driver_name'] ?? '');
            $driverPhone = sanitize($_POST['driver_phone'] ?? '');

            $result = madeyaRegisterVehicle($controllerId, $vehicleTypeId, $plate, $driverName, $driverPhone, $_POST['confirm_plate'] ?? '', madeyaStaffFromSession());
            if (!empty($result['success'])) {
                madeyaFuelAlertCheck($controllerId);
                // Remember this phone -> plate, so a later NFC tap of this driver's card can add the car.
                if ($driverPhone !== '') madeyaRememberDriverVehicle($driverPhone, $result['data']['plate_number'], $vehicleTypeId, $driverName);
            }

            $httpCode = isset($result['http_code']) ? $result['http_code'] : 200;
            unset($result['http_code']);
            jsonResponse($result, $httpCode);
            break;
            
        case 'get_vehicle_types':
            ensureExtraVehicleTypes();
            ensureCooldownColumn();
            ensureTankColumn();
            $types = db()->fetchAll(
                "SELECT * FROM vehicle_types WHERE is_active = 1 ORDER BY sort_order"
            );

            // When a controller is logged in, flag which types their
            // station is actually allowed to register today - no
            // assignment rows means unrestricted (every type allowed).
            if (isset($_SESSION['controller_id'])) {
                $allowedRows = db()->fetchAll(
                    "SELECT vehicle_type_id FROM controller_vehicle_types WHERE controller_id = ?",
                    [$_SESSION['controller_id']]
                );
                if ($allowedRows) {
                    $allowedIds = [];
                    foreach ($allowedRows as $r) { $allowedIds[(int)$r['vehicle_type_id']] = true; }
                    foreach ($types as &$t) {
                        $t['allowed'] = isset($allowedIds[(int)$t['id']]);
                    }
                    unset($t);
                } else {
                    foreach ($types as &$t) { $t['allowed'] = true; }
                    unset($t);
                }
            }

            jsonResponse(['success' => true, 'types' => $types]);
            break;
            
        case 'get_controllers':
            $controllers = db()->fetchAll(
                "SELECT id, station_name, station_address FROM controllers WHERE is_active = 1"
            );
            jsonResponse(['success' => true, 'controllers' => $controllers]);
            break;
            
        case 'public_stations':
            if (!madeyaDriverAuthorized()) {
                jsonResponse(['success' => false, 'code' => 'LOGIN_REQUIRED', 'message' => 'Please sign in with your EtelID to use this feature.'], 401);
            }
            // Live board for drivers: every active station, whether it is open today, and how many vehicles are queued.
            ensureStationColumns();
            $stations = db()->fetchAll(
                "SELECT id, station_name, station_address, latitude, longitude, is_open, open_hours, region
                 FROM controllers WHERE is_active = 1 ORDER BY is_open DESC, station_name ASC"
            );
            $counts = db()->fetchAll(
                "SELECT controller_id, vehicle_type_id, COUNT(*) AS n FROM queue WHERE status = 'queued' GROUP BY controller_id, vehicle_type_id"
            );
            $served = db()->fetchAll(
                "SELECT controller_id, COUNT(*) AS n FROM report WHERE report_date = ? GROUP BY controller_id",
                [date('Y-m-d')]
            );
            $vtypes = [];
            foreach (db()->fetchAll("SELECT id, name, name_am, icon FROM vehicle_types") as $vt) $vtypes[(int)$vt['id']] = $vt;
            $servedBy = [];
            foreach ($served as $r) $servedBy[(int)$r['controller_id']] = (int)$r['n'];
            $byStation = [];
            foreach ($counts as $r) $byStation[(int)$r['controller_id']][] = ['vehicle_type_id' => (int)$r['vehicle_type_id'], 'count' => (int)$r['n']];
            $out = [];
            foreach ($stations as $st) {
                $sid = (int)$st['id'];
                $types = [];
                $total = 0;
                foreach (($byStation[$sid] ?? []) as $t) {
                    $total += $t['count'];
                    $vt = $vtypes[$t['vehicle_type_id']] ?? ['name' => '', 'name_am' => '', 'icon' => ''];
                    $types[] = ['name' => $vt['name'], 'name_am' => $vt['name_am'], 'icon' => $vt['icon'], 'count' => $t['count']];
                }
                $out[] = [
                    'id' => $sid,
                    'name' => $st['station_name'],
                    'address' => $st['station_address'],
                    'lat' => $st['latitude'] !== null ? (float)$st['latitude'] : null,
                    'lng' => $st['longitude'] !== null ? (float)$st['longitude'] : null,
                    'is_open' => (int)$st['is_open'] === 1 && !madeyaDayClosed((int)$st['id']),
                    'open_hours' => $st['open_hours'],
                    'region' => $st['region'] ?: '',
                    'fuel_status' => ($fs = madeyaFuelStatus($sid)) && $fs['set'] ? $fs['status'] : '',
                    'day_closed' => (bool)madeyaDayClosed($sid),
                    'wait' => madeyaWaitEstimate($sid, $total),
                    'queued' => $total,
                    'served_today' => $servedBy[$sid] ?? 0,
                    'types' => $types,
                ];
            }
            jsonResponse(['success' => true, 'stations' => $out, 'updated_at' => date('c')]);
            break;

        case 'driver_active_queue':
            madeyaDriverGate();
            madeyaActiveQueue(sanitize($_GET['plate'] ?? ''), (int)($_GET['controller_id'] ?? 0), $_GET['list'] ?? 'normal');
            break;
            
        // ─── PUBLIC DRIVER SIGN-IN (EtelID) ─────────────────────────
        // Any EtelID holder may sign in here; it only unlocks the driver tools when an admin turns on
        // "Require EtelID for drivers" in Admin > Settings. It never grants controller or admin access.
        case 'driver_etelid_login':
            require_once __DIR__ . '/../includes/etelid_bridge.php';
            $identifier = sanitize($_POST['identifier'] ?? '');
            $password   = $_POST['password'] ?? '';
            if (empty($identifier) || empty($password)) {
                jsonResponse(['success' => false, 'message' => 'Enter your EtelID and password'], 400);
            }
            if (!checkRateLimit('madeya_driver_etelid', 8, 900, $identifier)) {
                jsonResponse(['success' => false, 'message' => 'Too many attempts. Try again in 15 minutes.'], 429);
            }
            $totp = isset($_POST['totp_code']) ? trim((string)$_POST['totp_code']) : '';
            $auth = etelid_bridge_authenticate($identifier, $password, $totp);
            if (isset($auth['error'])) {
                jsonResponse(['success' => false, 'message' => $auth['error'], 'requires_2fa' => !empty($auth['requires_2fa'])], 401);
            }
            clearRateLimit('madeya_driver_etelid', $identifier);
            $m = $auth['member'];
            if (session_status() === PHP_SESSION_ACTIVE) session_regenerate_id(true);
            $_SESSION['driver_member'] = ['name' => (string)($m['full_name'] ?? ''), 'phone' => (string)($m['phone'] ?? '')];
            jsonResponse(['success' => true, 'member' => ['name' => $_SESSION['driver_member']['name']]]);
            break;

        // ─── DRIVER ACCOUNT (EtelID): saved vehicles + own fuel history ──────
        case 'driver_my_vehicles':
        case 'driver_add_vehicle':
        case 'driver_remove_vehicle':
        case 'driver_fuel_history':
            require_once __DIR__ . '/../includes/driver_actions.php';
            madeyaDriverAction($action);
            break;

        case 'driver_logout':
            unset($_SESSION['driver_member']);
            jsonResponse(['success' => true]);
            break;

        case 'driver_session':
            $mem = madeyaDriverMember();
            jsonResponse(['success' => true, 'logged_in' => (bool)$mem, 'name' => $mem ? $mem['name'] : '', 'require_login' => madeyaSite()['require_login'], 'authorized' => madeyaDriverAuthorized()]);
            break;

        // ─── CONTROLLER ENDPOINTS ───────────────────────────────────
        
        case 'controller_login':
            // Local username/password login has been retired - EtelID SSO
            // (controller_etelid_login below) is the only supported sign-in method.
            jsonResponse(['success' => false, 'message' => 'Local login has been disabled. Please sign in with EtelID.'], 403);
            break;

        // ─── ETELID SINGLE SIGN-ON ──────────────────────────────────
        // Sign in with an EtelID (phone/EtelID/FIN + EtelID password)
        // instead of a locally-issued controller username/password.
        // Same pattern as Delivery & Ride's own etelid_login: verifies
        // server-to-server against the EtelID system, then finds-or-
        // creates the local controller account. Only ever grants
        // controller access, and only when either an existing
        // controllers row already matches this phone, or Etel Group's
        // central Employees panel has assigned this phone a role at
        // 'etel-madeya' - that assignment IS the deliberate-creation
        // act, so a random EtelID holder can't self-provision a
        // controller account just by signing in.
        case 'controller_etelid_login':
            require_once __DIR__ . '/../includes/etelid_bridge.php';

            $identifier = sanitize($_POST['identifier'] ?? '');
            $password   = $_POST['password'] ?? '';
            if (empty($identifier) || empty($password)) {
                jsonResponse(['success' => false, 'message' => 'Enter your EtelID and password'], 400);
            }

            if (!checkRateLimit('madeya_ctrl_etelid', 5, 900, $identifier)) {
                jsonResponse(['success' => false, 'message' => 'Too many attempts. Try again in 15 minutes.'], 429);
            }

            $totp = isset($_POST['totp_code']) ? trim((string)$_POST['totp_code']) : '';
            $auth = etelid_bridge_authenticate($identifier, $password, $totp);
            if (isset($auth['error'])) {
                jsonResponse(['success' => false, 'message' => $auth['error'], 'requires_2fa' => !empty($auth['requires_2fa'])], 401);
            }
            clearRateLimit('madeya_ctrl_etelid', $identifier);
            $member = $auth['member'];

            // Match on the last 9 digits, not an exact string - a
            // controller phone saved locally as '0936533606' must
            // still match an EtelID phone of '+251936533606' (both
            // valid, interchangeable ways to write the same Ethiopian
            // mobile number), not be treated as a different person.
            $normalizedTarget = etelid_bridge_normalize_phone($member['phone']);
            $controller = null;
            if ($normalizedTarget !== '') {
                foreach (db()->fetchAll("SELECT * FROM controllers WHERE is_active = 1") as $cand) {
                    if (etelid_bridge_normalize_phone($cand['phone']) === $normalizedTarget) {
                        $controller = $cand;
                        break;
                    }
                }
            }

            // Always check Etel Group's CURRENT role assignment, not just at
            // first-time creation - a role renamed or removed in the
            // Employees panel takes effect on the very next login here.
            $egRole = etelid_bridge_check_role('etel-madeya', $member['phone']);

            if (!$controller) {
                if (!$egRole) {
                    jsonResponse(['success' => false, 'message' => 'No controller account found for this EtelID. Ask an admin to add you first.'], 403);
                }
                $placeholderHash = password_hash(bin2hex(random_bytes(32)), PASSWORD_DEFAULT);
                $controllerId = db()->insert('controllers', [
                    'username'             => 'eid_' . preg_replace('/[^0-9]/', '', $member['phone']),
                    'password'             => $placeholderHash,
                    'full_name'            => $member['full_name'],
                    'phone'                => $member['phone'],
                    'staff_role'           => $egRole['role_at'],
                    'is_etelgroup_managed' => 1,
                    'is_active'            => 1,
                ]);
                $controller = db()->fetchOne("SELECT * FROM controllers WHERE id = ?", [$controllerId]);
            } else {
                $wasManaged = !empty($controller['is_etelgroup_managed']);
                if ($wasManaged && !$egRole) {
                    jsonResponse(['success' => false, 'message' => 'Your Etel Group role at Etel Madeya has been removed. Ask an admin to reassign it.'], 403);
                }
                if ($egRole) {
                    $updates = [];
                    if ($egRole['role_at'] !== $controller['staff_role']) $updates['staff_role'] = $egRole['role_at'];
                    if (!$wasManaged) $updates['is_etelgroup_managed'] = 1;
                    if ($updates) {
                        db()->update('controllers', $updates, 'id = ?', [$controller['id']]);
                        $controller = db()->fetchOne("SELECT * FROM controllers WHERE id = ?", [$controller['id']]);
                    }
                }
                // No egRole and never managed: true legacy controller - left untouched.
            }

            db()->update('controllers', ['last_login' => date('Y-m-d H:i:s')], 'id = ?', [$controller['id']]);

            if (session_status() === PHP_SESSION_ACTIVE) session_regenerate_id(true);
            $_SESSION['controller_id']       = $controller['id'];
            $_SESSION['controller_username'] = $controller['username'];
            $_SESSION['controller_name']     = $controller['full_name'];

            unset($controller['password']);
            jsonResponse(['success' => true, 'controller' => $controller, 'sso' => true]);
            break;

        case 'controller_logout':
            session_destroy();
            jsonResponse(['success' => true, 'message' => 'Logged out successfully']);
            break;
            
        case 'check_session':
            if (isset($_SESSION['controller_id'])) {
                $controller = db()->fetchOne(
                    "SELECT id, username, full_name, station_name, odd_even_rule FROM controllers WHERE id = ?",
                    [$_SESSION['controller_id']]
                );
                jsonResponse(['success' => true, 'logged_in' => true, 'controller' => $controller]);
            } else {
                jsonResponse(['success' => false, 'logged_in' => false]);
            }
            break;
            
        case 'get_queue':
            requireControllerAuth();
            
            $controllerId = $_SESSION['controller_id'];
            $vehicleTypeId = (int)($_GET['vehicle_type_id'] ?? 0);
            $queueType = $_GET['queue_type'] ?? 'normal';
            
            $queue = madeyaStaffQueue($controllerId, $vehicleTypeId, $queueType);
            
            jsonResponse(['success' => true, 'queue' => $queue, 'count' => count($queue)]);
            break;
            
        case 'serve_vehicle':
            requireControllerAuth();

            $queueId = (int)($_POST['queue_id'] ?? 0);
            $fuelGallons = (float)($_POST['fuel_gallons'] ?? 0);
            $fuelLiters = (float)($_POST['fuel_liters'] ?? 0);

            if (!$queueId) {
                jsonResponse(['success' => false, 'message' => 'Queue ID required'], 400);
            }
            if ($dc = madeyaDayClosed($_SESSION['controller_id'])) { $r = madeyaDayClosedResult($dc); $hc = $r['http_code']; unset($r['http_code']); jsonResponse($r, $hc); }

            // Get vehicle from queue - scoped to this controller's own
            // station so one controller can't serve (and thereby delete
            // from the queue, and credit fuel-used stats to their own
            // station) a vehicle that belongs to a different station.
            $vehicle = db()->fetchOne(
                "SELECT * FROM queue WHERE id = ? AND controller_id = ?",
                [$queueId, $_SESSION['controller_id']]
            );

            if (!$vehicle) {
                jsonResponse(['success' => false, 'message' => 'Vehicle not found']);
            }
            
            db()->beginTransaction();
            
            try {
                // Move to report
                db()->insert('report', [
                    'controller_id' => $vehicle['controller_id'],
                    'vehicle_type_id' => $vehicle['vehicle_type_id'],
                    'plate_number' => $vehicle['plate_number'],
                    'plate_parity' => $vehicle['plate_parity'],
                    'driver_name' => $vehicle['driver_name'],
                    'driver_phone' => $vehicle['driver_phone'],
                    'token' => $vehicle['token'],
                    'queue_type' => $vehicle['queue_type'],
                    'position' => $vehicle['position'],
                    'priority_tier' => $vehicle['priority_tier'],
                    'fuel_amount_gallons' => $fuelGallons,
                    'fuel_amount_liters' => $fuelLiters,
                    'registered_at' => $vehicle['registered_at'],
                    'report_date' => date('Y-m-d')
                ]);
                
                // Delete from queue
                db()->delete('queue', 'id = ?', [$queueId]);
                
                // Update fuel usage
                if ($fuelGallons > 0 || $fuelLiters > 0) {
                    db()->query(
                        "UPDATE controllers SET fuel_used = fuel_used + ?, liters_used = liters_used + ? WHERE id = ?",
                        [$fuelGallons, $fuelLiters, $vehicle['controller_id']]
                    );
                }
                
                db()->commit();
                madeyaFuelAlertCheck((int)$vehicle['controller_id']);
                
                jsonResponse(['success' => true, 'message' => 'Vehicle served successfully']);
                
            } catch (Exception $e) {
                db()->rollback();
                error_log("serve_vehicle failed: " . $e->getMessage());
                jsonResponse(['success' => false, 'message' => 'Failed to serve vehicle. Please try again.'], 500);
            }
            break;
            
        case 'remove_from_queue':
            requireControllerAuth();
            $queueId = (int)($_POST['queue_id'] ?? 0);
            if (!$queueId) {
                jsonResponse(['success' => false, 'message' => 'Queue ID required'], 400);
            }
            // Own station only, and only vehicles still waiting (queue, waiting list or VIP).
            $row = db()->fetchOne("SELECT id, plate_number FROM queue WHERE id = ? AND controller_id = ? AND status = 'queued'", [$queueId, $_SESSION['controller_id']]);
            if (!$row) {
                jsonResponse(['success' => false, 'message' => 'This vehicle is no longer in the queue'], 404);
            }
            $who = $_SESSION['controller_name'] ?? 'controller';
            db()->update('queue', ['status' => 'cancelled', 'notes' => 'Removed by ' . $who . ' on ' . date('Y-m-d H:i')], 'id = ?', [$queueId]);
            jsonResponse(['success' => true, 'message' => 'Plate removed from the queue']);
            break;

        case 'move_to_vip':
            requireControllerAuth();

            $queueId = (int)($_POST['queue_id'] ?? 0);

            if (!$queueId) {
                jsonResponse(['success' => false, 'message' => 'Queue ID required'], 400);
            }

            // Scoped to this controller's own station - see serve_vehicle
            // above for why (otherwise any controller could reorder any
            // other station's queue by guessing a queue_id).
            db()->update('queue', ['queue_type' => 'vip'], 'id = ? AND controller_id = ?', [$queueId, $_SESSION['controller_id']]);

            jsonResponse(['success' => true, 'message' => 'Moved to VIP queue']);
            break;

        case 'move_to_waiting':
            requireControllerAuth();

            $queueId = (int)($_POST['queue_id'] ?? 0);

            if (!$queueId) {
                jsonResponse(['success' => false, 'message' => 'Queue ID required'], 400);
            }

            db()->update('queue', ['queue_type' => 'waiting'], 'id = ? AND controller_id = ?', [$queueId, $_SESSION['controller_id']]);

            jsonResponse(['success' => true, 'message' => 'Moved to waiting queue']);
            break;
            
        case 'bulk_import':
            requireControllerAuth();
            $vehicleTypeId = (int)($_POST['vehicle_type_id'] ?? 0);
            if (empty($_POST['plates']) || !$vehicleTypeId) jsonResponse(['success' => false, 'message' => 'Missing required fields'], 400);
            $result = madeyaBulkImport((int)$_SESSION['controller_id'], $vehicleTypeId, $_POST['plates'], $_POST['confirm_plates'] ?? '', madeyaStaffFromSession());
            $httpCode = $result['http_code'] ?? 200;
            unset($result['http_code']);
            jsonResponse($result, $httpCode);
            break;

        case 'clear_queue':
            requireControllerAuth();
            
            $controllerId = $_SESSION['controller_id'];
            $vehicleTypeId = (int)($_POST['vehicle_type_id'] ?? 0);
            
            $sql = "DELETE FROM queue WHERE controller_id = ? AND status = 'queued'";
            $params = [$controllerId];
            
            if ($vehicleTypeId > 0) {
                $sql .= " AND vehicle_type_id = ?";
                $params[] = $vehicleTypeId;
            }
            
            db()->query($sql, $params);
            
            jsonResponse(['success' => true, 'message' => 'Queue cleared successfully']);
            break;
            
        case 'get_stats':
            requireControllerAuth();
            
            $controllerId = $_SESSION['controller_id'];

            $stats = [
                'total_queued' => db()->count('queue', 'controller_id = ? AND status = ?', [$controllerId, 'queued']),
                'total_served_today' => db()->count('report', 'controller_id = ? AND report_date = ?', [$controllerId, date('Y-m-d')]),
                'vip_count' => db()->count('queue', 'controller_id = ? AND queue_type = ? AND status = ?', [$controllerId, 'vip', 'queued']),
                'waiting_count' => db()->count('queue', 'controller_id = ? AND queue_type = ? AND status = ?', [$controllerId, 'waiting', 'queued'])
            ];

            $controllerRow = db()->fetchOne(
                "SELECT odd_even_rule, fuel_allocated, fuel_used, liters_allocated, liters_used FROM controllers WHERE id = ?",
                [$controllerId]
            );
            if ($controllerRow) {
                $stats['odd_even_rule'] = $controllerRow['odd_even_rule'];
                $stats['fuel_allocated'] = (float)$controllerRow['fuel_allocated'];
                $stats['fuel_used'] = (float)$controllerRow['fuel_used'];
                $stats['liters_allocated'] = (float)$controllerRow['liters_allocated'];
                $stats['liters_used'] = (float)$controllerRow['liters_used'];
            }

            $stats['liters'] = madeyaLiterStats($controllerId, date('Y-m-d'));
            $stats['fuel'] = madeyaFuelStatus($controllerId);
            $dcl = madeyaDayClosed($controllerId);
            $stats['day'] = ['closed' => (bool)$dcl, 'closed_at' => $dcl ? $dcl['closed_at'] : null, 'closed_by' => $dcl ? $dcl['closed_by'] : null, 'date' => date('Y-m-d')];
            jsonResponse(['success' => true, 'stats' => $stats]);
            break;

        case 'set_fuel_available':
            requireControllerAuth();
            $raw = trim((string)($_POST['liters'] ?? ''));
            if ($raw === '' || !is_numeric($raw) || (float)$raw < 0 || (float)$raw > 10000000) jsonResponse(['success' => false, 'message' => 'Enter the liters in the tank'], 400);
            $f = madeyaSetFuelReading((int)$_SESSION['controller_id'], (float)$raw, $_SESSION['controller_name'] ?? 'controller');
            madeyaFuelAlertCheck((int)$_SESSION['controller_id']);
            jsonResponse(['success' => true, 'message' => 'Tank reading saved', 'fuel' => $f]);
            break;

        case 'add_fuel_delivery':
            requireControllerAuth();
            $raw = trim((string)($_POST['liters'] ?? ''));
            if ($raw === '' || !is_numeric($raw) || (float)$raw <= 0 || (float)$raw > 10000000) jsonResponse(['success' => false, 'message' => 'Enter the delivered liters'], 400);
            $supplier = mb_substr(trim(sanitize($_POST['supplier'] ?? '')), 0, 120);
            $note = mb_substr(trim(sanitize($_POST['note'] ?? '')), 0, 200);
            $f = madeyaAddFuelDelivery((int)$_SESSION['controller_id'], (float)$raw, $supplier, $note, $_SESSION['controller_name'] ?? 'controller');
            madeyaFuelAlertCheck((int)$_SESSION['controller_id']);
            jsonResponse(['success' => true, 'message' => 'Delivery recorded: ' . round((float)$raw, 1) . ' L', 'fuel' => $f]);
            break;

        case 'get_fuel_deliveries':
            requireControllerAuth();
            ensureOpsTables();
            $rows = db()->fetchAll("SELECT id, kind, liters, supplier, note, tank_after, entered_by, created_at FROM fuel_deliveries WHERE controller_id = ? ORDER BY id DESC LIMIT 12", [(int)$_SESSION['controller_id']]);
            $sup = db()->fetchAll("SELECT supplier, COUNT(*) n FROM fuel_deliveries WHERE controller_id = ? AND supplier IS NOT NULL GROUP BY supplier ORDER BY n DESC LIMIT 8", [(int)$_SESSION['controller_id']]);
            jsonResponse(['success' => true, 'rows' => $rows ?: [], 'suppliers' => array_column($sup ?: [], 'supplier')]);
            break;

        case 'close_day':
            requireControllerAuth();
            $note = mb_substr(trim(sanitize($_POST['note'] ?? '')), 0, 200);
            $res = madeyaCloseDay((int)$_SESSION['controller_id'], $_SESSION['controller_name'] ?? 'controller', $note);
            jsonResponse($res, !empty($res['success']) ? 200 : 400);
            break;

        case 'check_import':
            requireControllerAuth();
            if (empty($_POST['plates'])) jsonResponse(['success' => false, 'message' => 'No plates provided'], 400);
            $result = madeyaImportCheck((int)($_POST['vehicle_type_id'] ?? 0), $_POST['plates'], !empty($_POST['confirm_ui']));
            $httpCode = $result['http_code'] ?? 200;
            unset($result['http_code']);
            jsonResponse($result, $httpCode);
            break;

        case 'get_report':
            requireControllerAuth();
            $controllerId = $_SESSION['controller_id'];
            $date = $_GET['date'] ?? $_POST['date'] ?? date('Y-m-d');
            $date = preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) ? $date : date('Y-m-d');
            $rows = db()->fetchAll(
                "SELECT r.*, vt.name as vehicle_type_name, vt.icon as vehicle_type_icon
                 FROM report r
                 LEFT JOIN vehicle_types vt ON vt.id = r.vehicle_type_id
                 WHERE r.controller_id = ? AND r.report_date = ?
                 ORDER BY r.served_at ASC",
                [$controllerId, $date]
            );
            jsonResponse(['success' => true, 'report' => $rows ?: [], 'total' => count($rows ?: []), 'liters' => madeyaLiterStats($controllerId, $date)]);
            break;

        default:
            jsonResponse(['success' => false, 'message' => 'Invalid action'], 400);
    }
    
} catch (Exception $e) {
    error_log("API Error: " . $e->getMessage());
    jsonResponse(['success' => false, 'message' => 'Server error. Please try again.'], 500);
}
