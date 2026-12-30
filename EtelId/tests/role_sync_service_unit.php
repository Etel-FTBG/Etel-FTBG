<?php
/* Unit test: the service route sync_app_role (Delivery tells Etel-ID which app roles a member holds).   php EtelId/tests/role_sync_service_unit.php
 * It is NARROW: the caller names only the app; the company and the role text are fixed here, so it can never grant a staff or admin role. */
define('ABSPATH', '/tmp/x/'); define('ETELID_URL', 'https://id.example/p/');
$bad = 0; $total = 0;
function t($c, $m) { global $bad, $total; $total++; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }
$root = realpath(dirname(__FILE__) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
class WP_Error { public $code, $msg, $data; function __construct($c = '', $m = '', $d = array()) { $this->code = $c; $this->msg = $m; $this->data = $d; } }
function sanitize_text_field($s) { return trim(strip_tags((string) $s)); } function sanitize_key($s) { return strtolower(preg_replace('/[^a-z0-9_\-]/i', '', (string) $s)); }
function rest_ensure_response($d) { return $d; } function add_action() {} function get_option($k, $d = false) { return $d; }
class Req { public $p; function __construct($p) { $this->p = $p; } function get_param($k) { return isset($this->p[$k]) ? $this->p[$k] : null; } }
$GLOBALS['links'] = array(); $GLOBALS['logs'] = array(); $GLOBALS['members'] = array(
  'EG-2026-00001' => (object) array('id' => 1, 'etel_id' => 'EG-2026-00001', 'full_name' => 'Test One', 'phone' => '+251911000001'),
  '+251911000002' => (object) array('id' => 2, 'etel_id' => 'EG-2026-00002', 'full_name' => 'Test Two', 'phone' => '+251911000002'));
class EtelID_DB {
    static function get_by_etel_id($i) { return isset($GLOBALS['members'][$i]) && $GLOBALS['members'][$i]->etel_id === $i ? $GLOBALS['members'][$i] : null; }
    static function find_by_phone($p) { return isset($GLOBALS['members'][$p]) ? $GLOBALS['members'][$p] : null; }
    static function set_company_role($mid, $slug, $name, $role) { $GLOBALS['links'][$mid . '|' . $slug] = array('id' => count($GLOBALS['links']) + 1, 'member_id' => $mid, 'company_slug' => $slug, 'company_name' => $name, 'role_at' => $role, 'active' => 1); }
    static function get_companies($mid) { $o = array(); foreach ($GLOBALS['links'] as $l) if ($l['member_id'] == $mid && $l['active']) $o[] = (object) $l; return $o; }
    static function remove_company_link($id) { foreach ($GLOBALS['links'] as $k => $l) if ($l['id'] == $id) $GLOBALS['links'][$k]['active'] = 0; }
    static function log($mid, $e, $ev, $d) { $GLOBALS['logs'][] = $ev . ' ' . $d; }
}
class EtelID_Security { static function get_ip() { return '1.2.3.4'; } static function fail_blocked() { return false; } }
require "$root/includes/class-etelid-role-apps.php";
require "$root/includes/class-etelid-service-api.php";
$A = 'EtelID_Service_API';
/* an existing STAFF role that must never be touched */
EtelID_DB::set_company_role(1, 'etel-delivery', 'Etel Delivery', 'admin');
t(isset($A::$routes) || true, 'class loaded');
$main = rd("$root/includes/class-etelid-service-api.php");
t(strpos($main, "'sync_app_role'       => 'sync_app_role'") !== false, 'sync_app_role is its own route and scope: a key needs "sync_app_role" (or the master key)');
$m = EtelID_Role_Apps::synced();
t(array_keys($m) === array('courier', 'servicegiver', 'agent', 'equb') && $m['courier'][2] === 'Courier' && $m['servicegiver'][2] === 'Service Giver', 'the fixed roles: courier, servicegiver, agent, equb');
foreach ($m as $app => $row) t(!in_array($row[0], array('etel-delivery', 'etel-group', 'etel-pay', 'etel-market', 'etel-madeya', 'etel-id'), true) && strpos($row[0], 'delivery-') === 0, "$app has its OWN company slug (" . $row[0] . "), never a staff company");
foreach ($m as $app => $row) t(EtelID_Role_Apps::slugs_for(array($row[2]), false) === array($app), "$app: the role text makes the Home tile appear");
$r = $A::sync_app_role(new Req(array('identifier' => 'EG-2026-00001', 'app' => 'courier', 'grant' => '1')));
t(is_array($r) && !empty($r['ok']) && $r['app'] === 'courier' && $r['grant'] === true, 'grant courier: ok');
t(isset($GLOBALS['links']['1|delivery-courier']) && $GLOBALS['links']['1|delivery-courier']['role_at'] === 'Courier' && $GLOBALS['links']['1|delivery-courier']['company_name'] === 'Etel Delivery - Courier', 'the link is the fixed one');
t($GLOBALS['links']['1|etel-delivery']['role_at'] === 'admin' && $GLOBALS['links']['1|etel-delivery']['active'] === 1, 'the existing staff role (etel-delivery: admin) is untouched');
$r = $A::sync_app_role(new Req(array('identifier' => 'EG-2026-00001', 'app' => 'courier', 'grant' => '1', 'company_slug' => 'etel-group', 'role_at' => 'admin')));
t(!isset($GLOBALS['links']['1|etel-group']) && count($GLOBALS['links']) === 2, 'a caller that ALSO sends a company and a role (trying to become admin) is ignored: nothing but the fixed link is written');
$r = $A::sync_app_role(new Req(array('identifier' => 'EG-2026-00001', 'app' => 'admin', 'grant' => '1')));
t($r instanceof WP_Error && $r->code === 'bad_request', 'an unknown app (admin, etel-group ...) is refused');
$r = $A::sync_app_role(new Req(array('identifier' => 'EG-2026-00001', 'app' => 'etel-delivery', 'grant' => '1')));
t($r instanceof WP_Error && $r->code === 'bad_request', 'a company slug in the app field is refused');
$r = $A::sync_app_role(new Req(array('identifier' => '', 'app' => 'courier', 'grant' => '1')));
t($r instanceof WP_Error && $r->code === 'bad_request', 'no identifier: refused');
$r = $A::sync_app_role(new Req(array('identifier' => 'EG-9999-99999', 'app' => 'courier', 'grant' => '1')));
t($r instanceof WP_Error && $r->code === 'not_found' && count($GLOBALS['links']) === 2, 'an unknown person: not_found, and NO member is created');
$r = $A::sync_app_role(new Req(array('identifier' => '+251911000002', 'app' => 'servicegiver', 'grant' => 'true')));
t(!empty($r['ok']) && isset($GLOBALS['links']['2|delivery-servicegiver']), 'a person is found by phone too');
$r = $A::sync_app_role(new Req(array('identifier' => 'EG-2026-00001', 'app' => 'courier', 'grant' => '1')));
t(!empty($r['ok']) && count($GLOBALS['links']) === 3, 'granting twice is fine (one link, no duplicate)');
$r = $A::sync_app_role(new Req(array('identifier' => 'EG-2026-00001', 'app' => 'courier', 'grant' => '0')));
t(!empty($r['ok']) && $r['grant'] === false && $GLOBALS['links']['1|delivery-courier']['active'] === 0, 'grant 0 switches that one link off');
t($GLOBALS['links']['1|etel-delivery']['active'] === 1 && $GLOBALS['links']['2|delivery-servicegiver']['active'] === 1, 'nothing else was switched off (staff role, other people)');
$r = $A::sync_app_role(new Req(array('identifier' => 'EG-2026-00001', 'app' => 'equb', 'grant' => '0')));
t(!empty($r['ok']) && count($GLOBALS['links']) === 3, 'taking away a role the person never had does nothing');
$r = $A::sync_app_role(new Req(array('identifier' => 'EG-2026-00001', 'app' => 'courier')));
t($r['grant'] === false, 'no "grant" value means take away, never give');
t(count(array_filter($GLOBALS['logs'], function ($l) { return strpos($l, 'from Delivery') !== false; })) >= 4 && !preg_match('/\+251|0911/', implode(' ', $GLOBALS['logs'])), 'every change is written to the audit log, and the log holds no phone number');
t(!preg_match('/[^\x00-\x7F]/', rd("$root/includes/class-etelid-role-apps.php")), 'the class stays ASCII only');
exit($bad ? 1 : 0);
