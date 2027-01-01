<?php
// Run: php delivery/tests/native_courier_test.php (no database required)
error_reporting(E_ALL); ini_set('display_errors', '1');
define('APP_VER', 'test');

class FakeCourierStatement {
    private $db;
    private $sql;
    private $rows = array();
    public function __construct($db, $sql) { $this->db = $db; $this->sql = $sql; }
    public function execute($params = array()) {
        $this->rows = array();
        if (strpos($this->sql, 'SELECT setting_key, setting_value') === 0) {
            foreach ($this->db->settings as $key => $value) $this->rows[] = array('setting_key' => $key, 'setting_value' => $value);
        } elseif (strpos($this->sql, 'SELECT 1 FROM users u JOIN couriers') === 0) {
            $uid = intval($params[0]);
            if (isset($this->db->users[$uid]) && in_array($uid, $this->db->couriers, true) && $this->db->users[$uid]['role'] === 'courier') $this->rows[] = array(1);
        } elseif (strpos($this->sql, 'SELECT u.id, u.name, u.phone FROM users') === 0) {
            $uid = intval($params[0]);
            if (isset($this->db->users[$uid]) && in_array($uid, $this->db->couriers, true) && $this->db->users[$uid]['role'] === 'courier') {
                $u = $this->db->users[$uid]; $this->rows[] = array('id' => $uid, 'name' => $u['name'], 'phone' => $u['phone']);
            }
        } elseif (strpos($this->sql, 'SELECT u.id FROM users u JOIN couriers') === 0) {
            $suffix = substr((string) $params[0], 1);
            foreach ($this->db->users as $uid => $u) {
                if (in_array($uid, $this->db->couriers, true) && $u['role'] === 'courier' && substr($u['phone'], -strlen($suffix)) === $suffix) $this->rows[] = array($uid);
            }
            $this->rows = array_slice($this->rows, 0, 2);
        } elseif (strpos($this->sql, 'INSERT INTO app_hub_settings') === 0) {
            $this->db->settings[$params[0]] = $params[1];
        }
        return true;
    }
    public function fetchAll($mode = null) {
        if ($mode === PDO::FETCH_COLUMN) return array_map(function ($r) { return reset($r); }, $this->rows);
        return $this->rows;
    }
    public function fetch($mode = null) { return $this->rows ? array_shift($this->rows) : false; }
    public function fetchColumn($column = 0) {
        if (!$this->rows) return false;
        $row = reset($this->rows);
        return array_values($row)[$column];
    }
}

class FakeCourierPdo {
    public $settings = array();
    public $users = array();
    public $couriers = array();
    public function query($sql) { $q = new FakeCourierStatement($this, $sql); $q->execute(); return $q; }
    public function prepare($sql) { return new FakeCourierStatement($this, $sql); }
    public function exec($sql) { return 0; }
}

class Resp extends Error { public $data; public $code2; public $ok; }
function ok($data = null) { $r = new Resp('ok'); $r->ok = true; $r->data = $data; throw $r; }
function fail($message, $code = 400, $extra = array()) { $r = new Resp($message); $r->ok = false; $r->code2 = $code; throw $r; }
function db() { return $GLOBALS['PDO']; }
function require_auth($pdo) { if (empty($GLOBALS['CUR'])) fail('Unauthorized', 401); return $GLOBALS['CUR']; }
function require_admin($pdo, $cap = null) {
    $u = require_auth($pdo);
    if (empty($u['is_admin']) || ($cap === 'owner.only' && empty($u['owner']))) fail('Owner only', 403);
    return $u;
}
require_once dirname(__DIR__) . '/api/lib/native_courier.php';
function call($action, $body, $user) {
    $GLOBALS['CUR'] = $user; $GLOBALS['body'] = $body;
    try {
        (function () use ($action, $body) { $GLOBALS['action'] = $action; require dirname(__DIR__) . '/api/controllers/HubAppsController.php'; })();
        return array('ok' => null, 'err' => 'fell through', 'code' => 0);
    } catch (Resp $r) {
        return array('ok' => $r->ok ? $r->data : null, 'err' => $r->ok ? null : $r->getMessage(), 'code' => $r->code2);
    }
}

$PDO = new FakeCourierPdo();
$PDO->users = array(
    901 => array('role' => 'courier', 'name' => 'Sample courier', 'phone' => '0900000901'),
    902 => array('role' => 'courier', 'name' => 'Other courier', 'phone' => '0900000902'),
    903 => array('role' => 'admin', 'name' => 'Sample admin', 'phone' => '0900000903'),
    904 => array('role' => 'customer', 'name' => 'Sample customer', 'phone' => '0900000904'),
);
$PDO->couriers = array(901, 902);
$PASS = 0; $FAILS = array();
function t($name, $condition, $detail = '') { global $PASS, $FAILS; if ($condition) $PASS++; else $FAILS[] = $name . ($detail !== '' ? ' -> ' . $detail : ''); }
$OWNER = array('id' => 1, 'name' => 'Sample owner', 'is_admin' => 1, 'owner' => 1, 'role' => 'admin');
$ADMIN = array('id' => 2, 'is_admin' => 1, 'owner' => 0, 'role' => 'admin');
$COURIER = array('id' => 901, 'is_admin' => 0, 'owner' => 0, 'role' => 'courier');

$answer = etel_native_courier_answers($PDO, $COURIER);
t('native Courier is off by default and has no minimum APK', $answer['native_courier']['on'] === false && $answer['native_courier']['min_version_code'] === 0);
t('only the owner may read Courier rollout settings', call('admin_native_courier_get', array(), $ADMIN)['code'] === 403);
t('only the owner may save Courier rollout settings', call('admin_native_courier_save', array('mode' => 'all'), $ADMIN)['code'] === 403);
t('an unknown rollout mode is refused', call('admin_native_courier_save', array('mode' => 'anyone'), $OWNER)['code'] === 422);
t('the map minimum cannot be lower than APK 22', call('admin_native_courier_save', array('min_version_code' => '21'), $OWNER)['code'] === 422);

$r = call('admin_native_courier_save', array('mode' => 'chosen', 'min_version_code' => '22', 'add_phone' => '0900000901'), $OWNER);
t('owner saves the chosen Courier and minimum APK', $r['ok'] && $r['ok']['mode'] === 'chosen' && $r['ok']['min_version_code'] === 22 && count($r['ok']['couriers']) === 1, json_encode($r));
$answer = etel_native_courier_answers($PDO, $COURIER);
t('chosen approved Courier gets the server switch', $answer['native_courier']['on'] === true && $answer['native_courier']['min_version_code'] === 22);
$OTHER = array('id' => 902, 'is_admin' => 0, 'owner' => 0, 'role' => 'courier');
t('an unchosen Courier does not get the switch', etel_native_courier_answers($PDO, $OTHER)['native_courier']['on'] === false);
$CUSTOMER = array('id' => 904, 'is_admin' => 0, 'owner' => 0, 'role' => 'customer');
t('a non-Courier role does not get the switch', etel_native_courier_answers($PDO, $CUSTOMER)['native_courier']['on'] === false);

$r = call('admin_native_courier_save', array('mode' => 'all'), $OWNER);
t('All is saved for current and future couriers', $r['ok'] && $r['ok']['mode'] === 'all');
t('All includes an unchosen Courier', etel_native_courier_answers($PDO, $OTHER)['native_courier']['on'] === true);
$r = call('admin_native_courier_save', array('mode' => 'off'), $OWNER);
t('Off disables native Courier again', $r['ok'] && $r['ok']['mode'] === 'off' && !etel_native_courier_answers($PDO, $COURIER)['native_courier']['on']);

echo 'PASSED: ' . $PASS . ' FAILED: ' . count($FAILS) . "\n";
foreach ($FAILS as $f) echo ' - ' . $f . "\n";
exit($FAILS ? 1 : 0);
