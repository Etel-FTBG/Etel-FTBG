<?php
/* Unit test: the admin chooses which ETEL apps look "coming soon" (option etelid_apps_soon, read by the member Home page).
 *   php EtelId/tests/apps_soon_unit.php */
define('ABSPATH', '/tmp/x/');
$bad = 0;
function t($c, $m) { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }
$root = realpath(dirname(__FILE__) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
class Stop extends Exception { public $out; function __construct($o) { $this->out = $o; } }
$GLOBALS['opt'] = array(); $GLOBALS['logs'] = array(); $GLOBALS['allowed'] = true;
function add_action() {} function get_option($k, $d = false) { return array_key_exists($k, $GLOBALS['opt']) ? $GLOBALS['opt'][$k] : $d; } function update_option($k, $v) { $GLOBALS['opt'][$k] = $v; return true; }
function sanitize_text_field($s) { return trim(strip_tags($s)); } function sanitize_key($s) { return strtolower(preg_replace('/[^a-z0-9_\-]/i', '', $s)); } function wp_unslash($s) { return $s; }
function check_ajax_referer() { return true; }
function wp_send_json_error($d) { throw new Stop(array('ok' => false) + $d); } function wp_send_json_success($d) { throw new Stop(array('ok' => true, 'data' => $d)); }
class EtelID_Auth { static function get_current_member() { return (object) array('id' => 1, 'etel_id' => 'EG-ADMIN'); } }
class EtelID_Staff { static function can($m, $action) { return $GLOBALS['allowed']; } }
class EtelID_DB { static function log($id, $e, $ev, $d) { $GLOBALS['logs'][] = $ev . ' ' . $d; } }
require "$root/includes/class-etelid-admin-panels.php";
function call($fn, $post = array()) { $_POST = $post; $_REQUEST = array('action' => 'x'); try { EtelID_Admin_Panels::$fn(); } catch (Stop $s) { return $s->out; } return null; }
$r = call('apps_soon_get');
t($r && $r['ok'] && count($r['data']['apps']) === 11 && !array_filter($r['data']['apps'], function ($a) { return $a['soon']; }), 'by default 11 apps are listed and none is "coming soon"');
$slugs = array_map(function ($a) { return $a['slug']; }, $r['data']['apps']);
t($slugs === array('ride', 'delivery', 'driver', 'pay', 'gebeya', 'madeya', 'courier', 'servicegiver', 'agent', 'equb', 'investor'), 'the apps are Ride, Delivery, Driver, Etel Pay, Etel Gebeya, Etel Madeya and the five role apps (the slugs the Home page checks)');
$r = call('apps_soon_save', array('soon' => 'pay,gebeya'));
t($r && $r['ok'] && $GLOBALS['opt']['etelid_apps_soon'] === 'pay,gebeya', 'saving stores the chosen slugs');
$on = array_map(function ($a) { return $a['slug']; }, array_filter($r['data']['apps'], function ($a) { return $a['soon']; }));
t(array_values($on) === array('pay', 'gebeya'), 'and the answer shows exactly those two as coming soon');
t(in_array('updated Apps shown as coming soon: pay, gebeya', $GLOBALS['logs'], true), 'the change is written to the audit log');
$r = call('apps_soon_save', array('soon' => 'ride,<b>x</b>,evil,pay,pay,../etc'));
t($GLOBALS['opt']['etelid_apps_soon'] === 'ride,pay', 'unknown names, markup and repeats are dropped; only real app slugs are kept');
$r = call('apps_soon_save', array('soon' => ''));
t($r && $r['ok'] && $GLOBALS['opt']['etelid_apps_soon'] === '', 'ticking nothing clears the list (every app is live again)');
$r = call('apps_soon_save', array());
t($r && $r['ok'] && $GLOBALS['opt']['etelid_apps_soon'] === '', 'saving with no field also clears the list');
$GLOBALS['allowed'] = false;
$GLOBALS['opt']['etelid_apps_soon'] = 'ride';
$r = call('apps_soon_save', array('soon' => 'pay'));
t($r && !$r['ok'] && $GLOBALS['opt']['etelid_apps_soon'] === 'ride', 'a member or staff without permission is refused and nothing changes');
$r = call('apps_soon_get'); t($r && !$r['ok'], 'reading the list is refused too');
/* access: Super Admin only */
$st = rd("$root/includes/class-etelid-staff.php");
t(strpos($st, 'apps_soon') === false, 'the actions are NOT in the staff capability map: only the Super Admin may use them');
t(strpos(rd("$root/includes/class-etelid-admin-panels.php"), "'etelid_panel_apps_soon_save'  => 'apps_soon_save'") !== false, 'the actions are registered');
/* the pages */
$home = rd("$root/templates/portal/home.php"); $ad = rd("$root/templates/portal/admin.php"); $pa = rd("$root/templates/portal/admin-apps.php"); $js = rd("$root/public/js/portal-apps-soon.js");
t(strpos($home, "get_option( 'etelid_apps_soon'") !== false && strpos($home, 'eid-app-tag') !== false && strpos($home, '>Soon<') !== false, 'the Home page reads the option and shows a visible "Soon" label on those apps');
t(strpos($ad, "'openAppsSoonModal'") !== false && strpos(rd("$root/public/js/portal-admin.js"), 'openAppsSoonModal: 1') !== false, 'the Admin tools page has an "Apps coming soon" row');
t(strpos($pa, 'if ( empty( $is_admin ) ) return;') !== false && strpos($pa, 'style="') === false && strpos($pa, 'id="eid-apps-modal" class="eap-modal"') !== false, 'the dialog is admin only, a kit dialog, with no inline style');
t(strpos($js, "'etelid_panel_apps_soon_get'") !== false && strpos($js, "'etelid_panel_apps_soon_save', { soon:") !== false && strpos($js, 'innerHTML') === false && strpos($js, 'confirm(') === false, 'the script calls the two actions, sends a comma list, and builds the list as text');
t(preg_match('/[^\x00-\x7F]/', $pa . $js) === 0 && strpos(rd("$root/templates/portal.php"), "admin-apps.php") !== false, 'ASCII only; the dialog is included outside the page container');
exit($bad ? 1 : 0);
