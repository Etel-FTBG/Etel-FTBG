<?php
// Staff roles + demo team: rules and storage, run for real on SQLite. Plus source wiring checks.
$P = 0; $F = 0;
function t($ok, $name) { global $P, $F; if ($ok) { $P++; } else { $F++; echo "FAIL: $name\n"; } }
require __DIR__ . '/../api/staff_demo.php';

$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
$pdo->exec("CREATE TABLE gebeya_admins (id INTEGER PRIMARY KEY AUTOINCREMENT, full_name TEXT, phone TEXT, password_hash TEXT, role TEXT, is_etelgroup_managed INT, etel_id TEXT, created_at TEXT)");
$pdo->exec("CREATE TABLE gebeya_admin_sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, admin_id INT, token TEXT, expires_at TEXT, created_at TEXT)");
$pdo->exec("CREATE TABLE gebeya_role_permissions (id INTEGER PRIMARY KEY AUTOINCREMENT, role_name TEXT, capabilities TEXT, created_at TEXT, updated_at TEXT)");
$pdo->exec("CREATE TABLE settings (key_name TEXT PRIMARY KEY, value TEXT)");
$pdo->exec("INSERT INTO gebeya_admins (full_name, phone, password_hash, role, is_etelgroup_managed, created_at) VALUES ('Real Owner','0911000001','x','Super Admin',0,'2026-01-01')");

// rules
t(count(eg_staff_roles()) === 10, '10 roles');
foreach (eg_staff_roles() as $k => $def) {
    t(eg_staff_demo_caps($def[1]) === array_values(array_diff($def[1], eg_staff_locked_caps())), "caps filtered for $k");
}
t(eg_staff_demo_caps(array('*', 'orders.view', 'finance.manage', 'settings.manage', 'users.manage', 'owner.only')) === array('orders.view'), 'locked caps removed');
t(eg_staff_demo_refusal(false, null) !== '', 'refused when test OFF');
t(eg_staff_demo_refusal(true, 'owner.only') !== '', 'owner.only refused');
t(eg_staff_demo_refusal(true, 'finance.manage') !== '', 'finance.manage refused');
t(eg_staff_demo_refusal(true, 'orders.view') === '', 'orders.view allowed when ON');
t(eg_staff_is_demo_phone('0900300003') && !eg_staff_is_demo_phone('0911000001') && !eg_staff_is_demo_phone('09003000'), 'demo phone check');
t(strlen(eg_staff_gen_password()) === 16 && eg_staff_gen_password() !== eg_staff_gen_password(), 'random 16-char password');

// storage
t(eg_staff_test_on($pdo) === false, 'test period default OFF');
$made = eg_staff_create_demo($pdo, 1);
t(count($made) === 10, '10 demo accounts made');
$again = eg_staff_create_demo($pdo, 1);
t(count($again) === 0, 'second create makes none');
$stored = $pdo->query('SELECT password_hash FROM gebeya_admins WHERE phone LIKE "09003000%"')->fetchAll(PDO::FETCH_COLUMN);
$plain = false; foreach ($made as $m) foreach ($stored as $h) if ($h === $m['password']) $plain = true;
t(!$plain && count($stored) === 10, 'only hashes stored');
t(count(array_unique(array_column($made, 'password'))) === 10, 'every password different');
t(eg_staff_demo_login($pdo, $made[0]['phone'], $made[0]['password']) === null, 'login refused while OFF');
eg_staff_set_test($pdo, true);
t(eg_staff_test_on($pdo) === true, 'test ON');
$hr = eg_staff_health_row($pdo);
t($hr['status'] === 'fail' && strpos($hr['msg'], 'OFF') !== false, 'System Diagnostics row is RED while the Test period is ON');
t(eg_staff_demo_login($pdo, $made[0]['phone'], 'wrong') === null, 'wrong password refused');
$ok = eg_staff_demo_login($pdo, $made[0]['phone'], $made[0]['password']);
t($ok && strlen($ok['token']) === 64, 'login works while ON');
t(eg_staff_is_demo($pdo, $ok['admin']) === true, 'is_demo true');
t(eg_staff_is_demo($pdo, array('id' => 1)) === false, 'real owner is not demo');
$caps = json_decode($pdo->query("SELECT capabilities FROM gebeya_role_permissions WHERE role_name = '" . $made[0]['role'] . "'")->fetchColumn(), true);
t(is_array($caps), 'role seeded');
$ov = eg_staff_overview($pdo);
t(count($ov['demo']) === 10 && strpos(json_encode($ov), $made[0]['password']) === false, 'overview has no passwords');
$np = eg_staff_demo_new_password($pdo, (int) $ok['admin']['id'], 1);
t($np && $np['password'] !== $made[0]['password'], 'new password made');
t((int) $pdo->query('SELECT COUNT(*) FROM gebeya_admin_sessions')->fetchColumn() === 0, 'new password cuts the sessions');
t(eg_staff_demo_new_password($pdo, 1, 1) === null, 'real admin cannot get a demo password');
$ok2 = eg_staff_demo_login($pdo, $np['phone'], $np['password']);
eg_staff_set_test($pdo, false);
t(eg_staff_health_row($pdo)['status'] === 'pass', 'System Diagnostics row is green when the Test period is OFF');
t((int) $pdo->query('SELECT COUNT(*) FROM gebeya_admin_sessions')->fetchColumn() === 0, 'OFF cuts demo sessions');
eg_staff_set_test($pdo, true);
$n = eg_staff_end_test($pdo, 1);
t($n === 10, 'end test removes 10');
t((int) $pdo->query("SELECT COUNT(*) FROM gebeya_admins")->fetchColumn() === 1, 'real owner kept');
t(eg_staff_test_on($pdo) === false, 'end test sets OFF');
t((int) $pdo->query("SELECT COUNT(*) FROM gebeya_staff_audit")->fetchColumn() > 3, 'audit written');
t(strpos(json_encode($pdo->query('SELECT detail FROM gebeya_staff_audit')->fetchAll()), $made[0]['password']) === false, 'no password in the log');

// wiring (source checks)
$cfg = file_get_contents(__DIR__ . '/../api/config.php');
$adm = file_get_contents(__DIR__ . '/../api/admin.php');
t(strpos($cfg, 'eg_staff_demo_refusal') !== false && strpos($cfg, 'eg_staff_demo_caps') !== false, 'config.php wired');
t(strpos($adm, "strncmp(\$action, 'staff_', 6)") !== false, 'admin.php dispatches staff_');
t(strpos($adm, 'eg_staff_demo_login') !== false && strpos($adm, "'test_period'") !== false, 'admin.php demo login and flags');
$h = file_get_contents(__DIR__ . '/../admin.html');
t(strpos($h, 'admin-staff.js') !== false && strpos($h, 'panel-staff') !== false && strpos($h, 'nav-item-staff') !== false, 'admin.html wired');
t(!preg_match('/[^\x00-\x7F]/', file_get_contents(__DIR__ . '/../api/staff_demo.php')), 'staff_demo.php is ASCII');
t(filesize(__DIR__ . '/../api/staff_demo.php') < 30000, 'under 30KB');
echo "passed $P, failed $F\n"; exit($F ? 1 : 0);
